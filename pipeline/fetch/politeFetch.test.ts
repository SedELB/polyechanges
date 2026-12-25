import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPoliteFetcher, MAX_RETRY_AFTER_MS, ResponseTooLargeError, retryAfterMs, RobotsDisallowedError } from './politeFetch.js';
import { startTestServer, type TestServer } from './testServer.js';

let server: TestServer;
beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  await server.close();
});

describe('createPoliteFetcher', () => {
  it('refuse une page interdite par robots.txt', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0 });
    await expect(fetcher.get(`${server.base}/prive/x`)).rejects.toBeInstanceOf(RobotsDisallowedError);
    expect(server.hits).not.toContain('/prive/x');
  });

  it("retourne le corps, le type de contenu et l'URL", async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0 });
    const r = await fetcher.get(`${server.base}/catalogue`);
    expect(r.body.toString()).toContain('catalogue');
    expect(r.contentType).toContain('text/html');
    expect(r.url).toBe(`${server.base}/catalogue`);
  });

  it('attend 3000 ms entre deux requêtes vers le même hôte', async () => {
    let t = 1_000_000;
    const sleeps: number[] = [];
    const fetcher = createPoliteFetcher({
      now: () => t,
      sleep: async (ms) => {
        sleeps.push(ms);
        t += ms;
      },
    });
    await fetcher.get(`${server.base}/catalogue`);
    await fetcher.get(`${server.base}/catalogue`);
    // robots.txt, page, page : 3 requêtes, donc 2 attentes
    expect(sleeps).toEqual([3000, 3000]);
  });

  it('envoie le User-Agent du projet', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0 });
    server.userAgents.length = 0;
    await fetcher.get(`${server.base}/catalogue`);
    expect(server.userAgents.length).toBeGreaterThan(0);
    for (const ua of server.userAgents) {
      expect(ua).toBe('polyechanges-collecteur/1.0 (projet etudiant non officiel)');
    }
  });

  it('garde la session d’un site et envoie les en-têtes demandés, seulement si on le demande', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, temoins: true, entetes: { accept: 'application/json' } });
    expect((await fetcher.get(`${server.base}/session`)).body.toString()).toBe('aucun témoin | application/json');
    expect((await fetcher.post(`${server.base}/session`, {})).body.toString()).toBe('JSESSIONID=abc; route=n1 | application/json');
    const ordinaire = createPoliteFetcher({ minDelayMs: 0 });
    await ordinaire.get(`${server.base}/session?a`);
    expect((await ordinaire.get(`${server.base}/session?a`)).body.toString()).toBe('aucun témoin | */*');
  });

  it('réessaie sur 5xx puis réussit', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    const r = await fetcher.get(`${server.base}/panne?k=a`);
    expect(r.body.toString()).toBe('revenu');
  });

  it('ne réessaie pas sur 404 et échoue', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    server.hits.length = 0;
    await expect(fetcher.get(`${server.base}/introuvable`)).rejects.toThrow(/404/);
    expect(server.hits.filter((h) => h === '/introuvable')).toHaveLength(1);
  });
});

describe('createPoliteFetcher : concurrence, délai dépassé et nouvelles tentatives', () => {
  it('espace de 3000 ms au moins des appels concurrents vers le même hôte', async () => {
    const t = 1_000_000;
    const sleeps: number[] = [];
    const fetcher = createPoliteFetcher({
      now: () => t,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    await Promise.all([
      fetcher.get(`${server.base}/catalogue?c=1`),
      fetcher.get(`${server.base}/catalogue?c=2`),
      fetcher.get(`${server.base}/catalogue?c=3`),
    ]);
    // robots.txt à t, puis les trois pages aux créneaux t+3000, t+6000, t+9000
    expect([...sleeps].sort((a, b) => a - b)).toEqual([3000, 6000, 9000]);
  });

  it("échoue quand l'hôte ne répond pas avant le délai", async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, timeoutMs: 50, retries: 0 });
    await expect(fetcher.get(`${server.base}/suspendu`)).rejects.toThrow();
  });

  it('échoue aussi quand le corps reste en suspens, et réessaie', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, timeoutMs: 50, retries: 1 });
    server.hits.length = 0;
    await expect(fetcher.get(`${server.base}/corps-suspendu`)).rejects.toThrow();
    expect(server.hits.filter((h) => h === '/corps-suspendu')).toHaveLength(2);
  });

  it('réessaie après une erreur réseau puis réussit', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    server.hits.length = 0;
    const r = await fetcher.get(`${server.base}/reseau?k=a`);
    expect(r.body.toString()).toBe('rétabli');
    expect(server.hits.filter((h) => h === '/reseau?k=a')).toHaveLength(2);
  });

  it('abandonne après 3 essais quand chaque réponse est un 5xx', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    server.hits.length = 0;
    await expect(fetcher.get(`${server.base}/toujours503?k=a`)).rejects.toThrow(/503/);
    expect(server.hits.filter((h) => h === '/toujours503?k=a')).toHaveLength(3);
  });
});

describe('createPoliteFetcher : post', () => {
  it('envoie le formulaire encodé et retourne la réponse', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0 });
    const r = await fetcher.post(`${server.base}/echo`, { publisher_id: '10', keyword: 'a b&c' });
    expect(r.body.toString()).toBe('POST application/x-www-form-urlencoded publisher_id=10&keyword=a+b%26c');
    expect(r.contentType).toContain('text/plain');
    expect(r.url).toBe(`${server.base}/echo`);
  });

  it('refuse une adresse interdite par robots.txt sans envoyer la requête', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0 });
    server.hits.length = 0;
    await expect(fetcher.post(`${server.base}/prive/x`, { a: '1' })).rejects.toBeInstanceOf(RobotsDisallowedError);
    expect(server.hits).not.toContain('/prive/x');
  });

  it('envoie le User-Agent du projet et respecte le délai par hôte', async () => {
    let t = 1_000_000;
    const sleeps: number[] = [];
    const fetcher = createPoliteFetcher({
      now: () => t,
      sleep: async (ms) => {
        sleeps.push(ms);
        t += ms;
      },
    });
    server.userAgents.length = 0;
    await fetcher.post(`${server.base}/echo`, { a: '1' });
    await fetcher.post(`${server.base}/echo`, { a: '2' });
    // robots.txt, post, post : 3 requêtes, donc 2 attentes
    expect(sleeps).toEqual([3000, 3000]);
    for (const ua of server.userAgents) {
      expect(ua).toBe('polyechanges-collecteur/1.0 (projet etudiant non officiel)');
    }
  });

  it('réessaie sur 5xx puis réussit, en renvoyant le même corps', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    const r = await fetcher.post(`${server.base}/panne?k=post`, { a: '1' });
    expect(r.body.toString()).toBe('revenu');
  });

  it('ne réessaie pas sur 404 et échoue', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    server.hits.length = 0;
    await expect(fetcher.post(`${server.base}/introuvable-post`, { a: '1' })).rejects.toThrow(/404/);
    expect(server.hits.filter((h) => h === '/introuvable-post')).toHaveLength(1);
  });

  it("échoue quand l'hôte ne répond pas avant le délai", async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, timeoutMs: 50, retries: 0 });
    await expect(fetcher.post(`${server.base}/suspendu`, { a: '1' })).rejects.toThrow();
  });
});

describe('taille maximale des réponses', () => {
  it('refuse tôt une réponse dont le content-length dépasse le maximum, sans nouvelle tentative', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, maxBytes: 500 });
    const before = server.hits.filter((h) => h === '/gros-declare').length;
    await expect(fetcher.get(`${server.base}/gros-declare`)).rejects.toBeInstanceOf(ResponseTooLargeError);
    expect(server.hits.filter((h) => h === '/gros-declare').length - before).toBe(1);
  });
  it('arrête la lecture d’un corps en morceaux qui dépasse le maximum', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, maxBytes: 1000 });
    const before = server.hits.filter((h) => h === '/gros-continu').length;
    await expect(fetcher.get(`${server.base}/gros-continu`)).rejects.toThrow(/trop volumineuse/);
    expect(server.hits.filter((h) => h === '/gros-continu').length - before).toBe(1);
  });
  it('accepte une réponse sous le maximum', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, maxBytes: 2000 });
    expect((await fetcher.get(`${server.base}/gros-continu`)).body.length).toBe(1200);
  });
});

/** Horloge factice : chaque attente avance le temps et est notée. */
function fakeClock() {
  let t = 1_000_000;
  const sleeps: number[] = [];
  return {
    sleeps,
    now: () => t,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      t += ms;
    },
  };
}

describe('createPoliteFetcher : Crawl-delay, 429 et Retry-After', () => {
  it.each([
    ['plus long que le délai minimal', 10, 10_000],
    ['plus court que le délai minimal', 1, 3000],
  ])('respecte un Crawl-delay %s', async (_, crawlDelay, expected) => {
    const host = await startTestServer({ robotsTxt: `User-agent: *\nCrawl-delay: ${crawlDelay}\n` });
    try {
      const clock = fakeClock();
      const fetcher = createPoliteFetcher({ now: clock.now, sleep: clock.sleep });
      await fetcher.get(`${host.base}/catalogue`);
      await fetcher.get(`${host.base}/catalogue`);
      expect(clock.sleeps).toEqual([expected, expected]);
    } finally {
      await host.close();
    }
  });

  it('réessaie un 429 après le Retry-After demandé', async () => {
    const clock = fakeClock();
    const fetcher = createPoliteFetcher({ minDelayMs: 0, now: clock.now, sleep: clock.sleep });
    const r = await fetcher.get(`${server.base}/trop-vite?k=a`);
    expect(r.body.toString()).toBe('servi');
    expect(clock.sleeps).toEqual([2000]);
  });

  it(`plafonne le Retry-After à ${MAX_RETRY_AFTER_MS / 1000} s`, async () => {
    const clock = fakeClock();
    const fetcher = createPoliteFetcher({ minDelayMs: 0, now: clock.now, sleep: clock.sleep });
    await fetcher.get(`${server.base}/trop-vite-long?k=a`);
    expect(clock.sleeps).toEqual([MAX_RETRY_AFTER_MS]);
  });

  it('échoue après les nouvelles tentatives sur un 429 persistant', async () => {
    const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 2 });
    server.hits.length = 0;
    await expect(fetcher.get(`${server.base}/toujours429`)).rejects.toThrow(/429/);
    expect(server.hits.filter((h) => h === '/toujours429')).toHaveLength(3);
  });

  it('un 429 sur robots.txt ne vaut pas « tout permis » : la page n’est pas demandée', async () => {
    const host = await startTestServer({ robotsStatus: 429 });
    try {
      const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 1 });
      await expect(fetcher.get(`${host.base}/catalogue`)).rejects.toThrow(/429/);
      expect(host.hits).not.toContain('/catalogue');
    } finally {
      await host.close();
    }
  });

  it('un robots.txt revenu après un 429 est lu normalement', async () => {
    const host = await startTestServer({ robotsStatus: 429, robotsFailures: 1 });
    try {
      const fetcher = createPoliteFetcher({ minDelayMs: 0, retries: 1 });
      await expect(fetcher.get(`${host.base}/prive/x`)).rejects.toBeInstanceOf(RobotsDisallowedError);
      expect((await fetcher.get(`${host.base}/catalogue`)).body.toString()).toContain('catalogue');
    } finally {
      await host.close();
    }
  });
});

describe('retryAfterMs', () => {
  const now = Date.parse('2026-11-25T12:00:00Z');
  it.each([
    [null, 0],
    ['', 0],
    ['5', 5000],
    ['0', 0],
    ['3600', MAX_RETRY_AFTER_MS],
    ['Wed, 25 Nov 2026 12:00:30 GMT', 30_000],
    ['Wed, 25 Nov 2026 11:00:00 GMT', 0],
    ['n’importe quoi', 0],
  ])('%s → %i ms', (header, expected) => {
    expect(retryAfterMs(header, now)).toBe(expected);
  });
});
