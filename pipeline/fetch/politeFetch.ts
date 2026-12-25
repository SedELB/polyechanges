import robotsModule from 'robots-parser';

export const USER_AGENT = 'polyechanges-collecteur/1.0 (projet etudiant non officiel)';

export class RobotsDisallowedError extends Error {
  constructor(url: string) {
    super(`robots.txt interdit l'accès à ${url}`);
    this.name = 'RobotsDisallowedError';
  }
}

export class ResponseTooLargeError extends Error {
  constructor(url: string, max: number) {
    super(`Réponse de ${url} trop volumineuse (plus de ${max} octets)`);
    this.name = 'ResponseTooLargeError';
  }
}

export interface FetchResult {
  body: Buffer;
  contentType: string;
  url: string;
}

export interface PoliteFetcher {
  get(url: string): Promise<FetchResult>;
  /** Envoie un formulaire (application/x-www-form-urlencoded) avec les mêmes règles que `get`. */
  post(url: string, form: Record<string, string>): Promise<FetchResult>;
}

export interface PoliteFetcherJson extends PoliteFetcher {
  /** Envoie une requête JSON, comme le font certaines pages, avec les mêmes règles que `get`. */
  postJson(url: string, corps: unknown): Promise<FetchResult>;
}

/** Le corps d'un envoi, tel qu'il part. */
interface Envoi {
  type: string;
  corps: string;
}

export interface PoliteFetcherOptions {
  minDelayMs?: number;
  timeoutMs?: number;
  retries?: number;
  /** Taille maximale d'une réponse, en octets (défaut 50 Mo). */
  maxBytes?: number;
  /** En-têtes ajoutés à chaque requête, sauf robots.txt. */
  entetes?: Record<string, string>;
  /** Garde les témoins (cookies) d'un hôte pendant la visite, pour les sites qui ouvrent une session. */
  temoins?: boolean;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

interface Robots {
  isAllowed(url: string, ua?: string): boolean | undefined;
  getCrawlDelay(ua?: string): number | undefined;
}

/** Attente maximale demandée par un `Retry-After` (429 ou 503) que le collecteur accepte de respecter. */
export const MAX_RETRY_AFTER_MS = 60_000;

/** Lit `Retry-After` (secondes ou date HTTP) en millisecondes, plafonné à `MAX_RETRY_AFTER_MS` ; 0 s'il est absent ou illisible. */
export function retryAfterMs(header: string | null, nowMs: number): number {
  if (!header) return 0;
  const value = header.trim();
  let ms: number;
  if (/^\d+$/.test(value)) ms = Number(value) * 1000;
  else {
    const date = Date.parse(value);
    if (Number.isNaN(date)) return 0;
    ms = date - nowMs;
  }
  return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, ms));
}

/** Statuts qui méritent une nouvelle tentative, en plus des erreurs réseau : trop de requêtes, et toute erreur 5xx. */
const isRetryable = (status: number) => status === 429 || status >= 500;

// Les types du paquet (CommonJS) ne décrivent pas l'import par défaut sous NodeNext.
const robotsParser = robotsModule as unknown as (url: string, robotsTxt: string) => Robots;

export function createPoliteFetcher(opts: PoliteFetcherOptions = {}): PoliteFetcherJson {
  const minDelayMs = opts.minDelayMs ?? 3000;
  const timeoutMs = opts.timeoutMs ?? 30000;
  const retries = opts.retries ?? 2;
  const maxBytes = opts.maxBytes ?? 50 * 1024 * 1024;
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  /** Témoins reçus, par hôte puis par nom. */
  const temoins = new Map<string, Map<string, string>>();
  const lastRequestAt = new Map<string, number>();
  /** Délai propre à un hôte : max(minDelayMs, Crawl-delay de son robots.txt). */
  const delayByOrigin = new Map<string, number>();
  /** Pas de requête vers cet hôte avant cet instant (Retry-After). */
  const notBefore = new Map<string, number>();
  const robotsByOrigin = new Map<string, Promise<Robots | null>>();

  async function waitTurn(origin: string): Promise<void> {
    // Le créneau est réservé de façon synchrone : deux appels concurrents ne partagent jamais le même.
    const last = lastRequestAt.get(origin);
    const t = now();
    const delay = delayByOrigin.get(origin) ?? minDelayMs;
    const slot = Math.max(t, last === undefined ? t : last + delay, notBefore.get(origin) ?? t);
    lastRequestAt.set(origin, slot);
    if (slot > t) await sleep(slot - t);
  }

  interface Fetched {
    status: number;
    ok: boolean;
    contentType: string;
    url: string;
    body: Buffer;
  }

  function entetesPour(origin: string, type: string | undefined, robots: boolean): Record<string, string> {
    const recus = [...(temoins.get(origin) ?? [])].map(([nom, valeur]) => `${nom}=${valeur}`).join('; ');
    return {
      ...(!robots && opts.entetes),
      ...(recus && { cookie: recus }),
      ...(type && { 'content-type': type }),
      'user-agent': USER_AGENT,
    };
  }

  function garderTemoins(origin: string, res: Response): void {
    if (!opts.temoins) return;
    const recus = temoins.get(origin) ?? new Map<string, string>();
    for (const [, nom, valeur] of res.headers.getSetCookie().flatMap((c) => [/^([^=;]+)=([^;]*)/.exec(c) ?? []])) if (nom) recus.set(nom.trim(), valeur ?? '');
    temoins.set(origin, recus);
  }

  /** Lit le corps en s'arrêtant dès que la taille maximale est dépassée. */
  async function readBody(res: Response, url: string): Promise<Buffer> {
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) {
      await res.body?.cancel();
      throw new ResponseTooLargeError(url, maxBytes);
    }
    if (!res.body) return Buffer.alloc(0);
    const reader = res.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ResponseTooLargeError(url, maxBytes);
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  }

  /**
   * Une requête vers l'hôte, lecture du corps comprise, avec délai et nouvelles tentatives (429, 5xx, erreur réseau,
   * délai dépassé). Un 429 ou un 503 avec `Retry-After` repousse la tentative suivante d'autant (60 s au plus).
   */
  async function request(url: string, envoi?: Envoi): Promise<Fetched> {
    const origin = new URL(url).origin;
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      await waitTurn(origin);
      try {
        const res = await fetch(url, {
          method: envoi ? 'POST' : 'GET',
          headers: entetesPour(origin, envoi?.type, url === `${origin}/robots.txt`),
          body: envoi?.corps,
          signal: AbortSignal.timeout(timeoutMs),
        });
        garderTemoins(origin, res);
        const body = await readBody(res, url);
        if (isRetryable(res.status)) {
          const wait = retryAfterMs(res.headers.get('retry-after'), now());
          if (wait > 0) notBefore.set(origin, Math.max(notBefore.get(origin) ?? 0, now() + wait));
          throw new Error(`HTTP ${res.status} pour ${url}`);
        }
        return {
          status: res.status,
          ok: res.ok,
          contentType: res.headers.get('content-type') ?? '',
          url: res.url || url,
          body,
        };
      } catch (err) {
        if (err instanceof ResponseTooLargeError) throw err;
        lastError = err;
      }
    }
    throw lastError;
  }

  async function loadRobots(origin: string): Promise<Robots | null> {
    const robotsUrl = `${origin}/robots.txt`;
    // Un 429 ou un 5xx persistant fait échouer `request` : l'hôte n'est alors pas considéré comme ouvert.
    const res = await request(robotsUrl);
    if (!res.ok) return null; // pas de robots.txt (404 et autres 4xx) : tout est permis
    const robots = robotsParser(robotsUrl, res.body.toString('utf8'));
    const crawlDelay = robots.getCrawlDelay(USER_AGENT);
    if (crawlDelay !== undefined && Number.isFinite(crawlDelay) && crawlDelay > 0) {
      delayByOrigin.set(origin, Math.max(minDelayMs, crawlDelay * 1000));
    }
    return robots;
  }

  function getRobots(origin: string): Promise<Robots | null> {
    let cached = robotsByOrigin.get(origin);
    if (!cached) {
      cached = loadRobots(origin);
      robotsByOrigin.set(origin, cached);
      cached.catch(() => robotsByOrigin.delete(origin));
    }
    return cached;
  }

  async function polite(url: string, envoi?: Envoi): Promise<FetchResult> {
    const robots = await getRobots(new URL(url).origin);
    if (robots && robots.isAllowed(url, USER_AGENT) === false) throw new RobotsDisallowedError(url);
    const res = await request(url, envoi);
    if (!res.ok) throw new Error(`HTTP ${res.status} pour ${url}`);
    return { body: res.body, contentType: res.contentType, url: res.url };
  }

  return {
    get: (url) => polite(url),
    post: (url, form) => polite(url, { type: 'application/x-www-form-urlencoded', corps: new URLSearchParams(form).toString() }),
    postJson: (url, corps) => polite(url, { type: 'application/json', corps: JSON.stringify(corps) }),
  };
}
