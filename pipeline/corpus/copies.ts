/**
 * Les réponses officielles, gardées telles que reçues dans `data/raw/corpus/<université>.sqlite` (hors de git : elles nomment
 * les professeurs). Chaque réponse n'est demandée qu'une fois : un téléchargement coupé reprend où il s'est arrêté.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import Database from 'better-sqlite3';
import { createPoliteFetcher, type FetchResult, type PoliteFetcherJson } from '../fetch/politeFetch.js';

export const DOSSIER_COPIES = process.env['CORPUS_COPIES'] ?? 'data/raw/corpus';

export interface Copie {
  cle: string;
  url: string;
  corps: Buffer;
  consulteLe: string;
}

export interface Copies {
  a(cle: string): boolean;
  lire(cle: string): Copie | null;
  garder(cle: string, r: FetchResult): Copie;
  toutes(prefixe: string): Copie[];
  fermer(): void;
}

export function ouvrirCopies(universite: string, chemin = join(DOSSIER_COPIES, `${universite}.sqlite`)): Copies {
  if (chemin !== ':memory:') mkdirSync(DOSSIER_COPIES, { recursive: true });
  const base = new Database(chemin);
  base.pragma('journal_mode = WAL');
  base.exec('CREATE TABLE IF NOT EXISTS copies (cle TEXT PRIMARY KEY, url TEXT NOT NULL, consulteLe TEXT NOT NULL, corps BLOB NOT NULL) WITHOUT ROWID');
  type Rang = { cle: string; url: string; consulteLe: string; corps: Buffer };
  const ouvrir = (r: Rang): Copie => ({ ...r, corps: gunzipSync(r.corps) });
  const une = base.prepare('SELECT * FROM copies WHERE cle = ?');
  const plusieurs = base.prepare('SELECT * FROM copies WHERE cle >= ? AND cle < ? ORDER BY cle');
  const ajouter = base.prepare('INSERT OR REPLACE INTO copies VALUES (?, ?, ?, ?)');
  const presente = base.prepare('SELECT 1 FROM copies WHERE cle = ?');
  return {
    a: (cle) => presente.get(cle) !== undefined,
    lire: (cle) => {
      const r = une.get(cle) as Rang | undefined;
      return r ? ouvrir(r) : null;
    },
    garder: (cle, { url, body }) => {
      const consulteLe = new Date().toISOString();
      ajouter.run(cle, url, consulteLe, gzipSync(body));
      return { cle, url, corps: body, consulteLe };
    },
    toutes: (prefixe) => (plusieurs.all(prefixe, `${prefixe}\uffff`) as Rang[]).map(ouvrir),
    fermer: () => base.close(),
  };
}

/** Une réponse inattendue : page d'erreur, session perdue, mauvaise langue. Elle n'est jamais gardée. */
export class ReponseRefusee extends Error {}

export interface Visite {
  /** Demande une réponse, sauf si elle est déjà gardée. `valide` refuse une page d'erreur : la visite rouvre alors la page d'accueil et réessaie une fois. */
  demander(cle: string, requete: (f: PoliteFetcherJson) => Promise<FetchResult>, valide: (corps: string) => boolean): Promise<Copie>;
}

const ECHECS_DE_SUITE = 8;
/** Après huit échecs sans aucune réponse, la connexion est coupée : on attend de plus en plus longtemps, un seul essai à la fois. */
const PAUSES_MINUTES = [1, 2, 5, 10, 20, 30, 60];
const sansReponse = (e: unknown): boolean => e instanceof TypeError && e.message === 'fetch failed';
const dormir = (ms: number): Promise<void> => new Promise((suite) => setTimeout(suite, ms));

interface OptionsVisite {
  accueil?: string;
  delaiMs?: number;
  entetes?: Record<string, string>;
  attendre?: (ms: number) => Promise<void>;
}

/** Une visite polie : robots.txt respecté, une requête à la fois, avec une pause. Huit refus de suite arrêtent tout. */
export function ouvrirVisite(copies: Copies, { accueil, delaiMs = 1500, entetes, attendre = dormir }: OptionsVisite): Visite {
  const fetcher = createPoliteFetcher({ minDelayMs: delaiMs, timeoutMs: 90_000, temoins: true, ...(entetes && { entetes }) });
  let ouverte = !accueil;
  let echecs = 0;
  const ouvrir = async (): Promise<void> => {
    if (accueil) await fetcher.get(accueil);
    ouverte = true;
  };
  const essayer = async (cle: string, requete: (f: PoliteFetcherJson) => Promise<FetchResult>, valide: (corps: string) => boolean): Promise<Copie> => {
    let cause: unknown;
    for (let essai = 0; essai < 2; essai++) {
      try {
        if (!ouverte) await ouvrir();
        const r = await requete(fetcher);
        if (!valide(r.body.toString('utf8'))) throw new ReponseRefusee(`réponse inattendue pour ${cle}`);
        echecs = 0;
        return copies.garder(cle, r);
      } catch (e) {
        cause = e;
        ouverte = !accueil;
      }
    }
    throw cause;
  };
  return {
    async demander(cle, requete, valide) {
      const deja = copies.lire(cle);
      if (deja) return deja;
      let cause: unknown;
      try {
        return await essayer(cle, requete, valide);
      } catch (e) {
        cause = e;
      }
      // « Cette page n'existe pas » est une réponse claire du site : elle ne compte pas parmi les échecs qui arrêtent tout.
      if (/HTTP 4(?:04|10)\b/.test(String(cause))) throw new ReponseRefusee(`${cle} : ${String(cause)}`);
      if (++echecs < ECHECS_DE_SUITE) throw cause instanceof ReponseRefusee ? cause : new ReponseRefusee(`${cle} : ${String(cause)}`);
      for (const minutes of PAUSES_MINUTES) {
        if (!sansReponse(cause)) break;
        console.log(`  aucune réponse : nouvel essai dans ${minutes} min`);
        await attendre(minutes * 60_000);
        try {
          return await essayer(cle, requete, valide);
        } catch (e) {
          cause = e;
        }
      }
      throw new Error(`Arrêt après ${ECHECS_DE_SUITE} échecs de suite`, { cause });
    },
  };
}

/** Avance dans une liste en disant où on en est ; un cours refusé est compté, jamais inventé. */
export async function avancer<T>(nom: string, liste: readonly T[], faire: (x: T) => Promise<void>): Promise<void> {
  const debut = Date.now();
  let refus = 0;
  for (const [i, x] of liste.entries()) {
    try {
      await faire(x);
    } catch (e) {
      if (!(e instanceof ReponseRefusee)) throw e;
      refus++;
      console.log(`  refusé : ${e.message.slice(0, 200)}`);
    }
    if ((i + 1) % 100 === 0 || i + 1 === liste.length) {
      const minutes = (Date.now() - debut) / 60_000;
      console.log(`${nom} : ${i + 1}/${liste.length} (${refus} refusés, ${minutes.toFixed(1)} min, reste ${((minutes / (i + 1)) * (liste.length - i - 1)).toFixed(0)} min)`);
    }
  }
}
