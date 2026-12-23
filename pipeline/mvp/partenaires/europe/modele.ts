/**
 * Lecture des catalogues officiels des universités d'Europe (`npm run lire-europe`). Un fichier par université, nommé
 * comme elle (`<universite>.ts`), exporte par défaut un `LecteurEurope`. Rien n'est déduit : un champ que la page ne
 * publie pas reste `null`.
 */
import { snapshotText } from '../../../provenance/snapshotText.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

/** Une page lue : la copie brute rangée dans data/raw, sa date et son empreinte. */
export interface Page {
  corps: Buffer;
  consulteLe: string;
  sha256: string;
}
/** Rend la copie déjà rangée, sinon télécharge poliment (robots.txt, délai entre deux pages). */
export type Lire = (url: string) => Promise<Page>;

/** Langue d'enseignement publiée : le site garde les cours donnés en anglais ou en français. */
export type LangueCours = 'en' | 'fr';

export interface CoursEurope extends CoursLuAsie {
  /** Langues dans lesquelles le cours se donne, telles que publiées. */
  langues: LangueCours[];
  /** Langue du texte de la description ; `autre` : ni en anglais ni en français. */
  langueDescription: 'en' | 'fr' | 'autre';
  /** Page officielle que l'étudiant peut ouvrir. */
  url: string;
  /** Copie lue. */
  page: Page;
}

export interface LecteurEurope {
  universite: string;
  /** Ce qui prouve la langue d'enseignement, et où. */
  preuveLangue: { texte: string; url: string };
  /** Ce qui a été lu et ce qui manque, en une ou deux phrases (pour data/preuves/langue-europe.md). */
  portee: string;
  /** Attente entre deux pages d'un même site, en millisecondes (1 500 par défaut). */
  delaiMs?: number;
  collecter(lire: Lire): Promise<CoursEurope[]>;
}

export const html = (p: Page): string => p.corps.toString('utf8');
export const pagesPdf = (p: Page): Promise<string[][]> => snapshotText(p.corps, 'application/pdf');

/** Lit une page, ou `null` si elle n'existe plus (404) : les listes gardent l'adresse de cours retirés. */
export async function lireOuRien(lire: Lire, url: string): Promise<Page | null> {
  try {
    return await lire(url);
  } catch (e) {
    if (/HTTP 40[34]|HTTP 410/.test(String(e))) return null;
    throw e;
  }
}

export { heuresParSemaine } from '../lecteursAsie.js';
export { normalizeText } from '../../../provenance/snapshotText.js';
