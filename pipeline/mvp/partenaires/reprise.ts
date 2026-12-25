import { langueDe, partieAnglaise } from './descriptions.js';
import { type CollecteHotes, type CoursCollecte, niveauPublie } from './coursHotes.js';

/** Un cours tel que le premier site le publiait (branche `nuit/partenaires`, `site/public/data/host-courses.json`). */
export interface CoursPremierSite {
  universityId: string;
  code: string;
  title: string;
  description: string | null;
  credits: number | null;
  level: string;
  sourceUrl: string;
  collectedAt: string;
  snapshotSha256: string | null;
}

/**
 * Convertit la liste d'une université du premier site. Une description en chinois et en anglais ne garde que l'anglais,
 * seul lu par le critère ; sans assez d'anglais, elle reste telle quelle et n'est pas comparée.
 */
export function reprendre(universite: string, cours: readonly CoursPremierSite[]): CollecteHotes {
  return {
    universite,
    cours: cours
      .filter((c) => c.universityId === universite)
      .map((c) => {
        const source = { url: c.sourceUrl, consulteLe: c.collectedAt };
        return {
          code: c.code,
          titre: c.title.replace(/\s+/g, ' ').trim(),
          credits: c.credits,
          heures: null,
          niveau: niveauPublie(c.level),
          source,
          description: descriptionDe(c, source),
        };
      })
      .sort((a, b) => (a.code < b.code ? -1 : 1)),
  };
}

/** Adresse d'une salle de cours en ligne (Google Meet, Zoom, Teams, Webex). */
export const LIEN_DE_REUNION = /\s*https?:\/\/(?:[\w-]+\.)*(?:meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)\/\S*/gi;

/** Retire les liens vers une salle de cours en ligne : n'importe qui pourrait y entrer. Le reste du texte ne change pas. */
export const sansLienDeReunion = (texte: string): string => texte.replace(LIEN_DE_REUNION, '');

/** Une phrase qui contient une adresse courriel ; un point suivi d'une lettre ne finit pas la phrase. */
const PHRASE_AVEC_COURRIEL = /(?:[^.!?\n@]|\.(?=\S))*[\w+-]@[\w-]+\.[a-z](?:[^.!?\n]|\.(?=\S))*[.!?]?/gi;

/** Une description sans ses consignes pratiques : ni salle de cours en ligne, ni phrase qui donne un courriel. */
export const sansAdresse = (texte: string): string => sansLienDeReunion(texte).replace(PHRASE_AVEC_COURRIEL, '');

function descriptionDe(c: CoursPremierSite, source: { url: string; consulteLe: string }): CoursCollecte['description'] {
  const publie = sansAdresse(c.description ?? '').trim();
  if (publie.length < 20) return null;
  const texte = partieAnglaise(publie) ?? publie;
  return { texte, plan: null, langue: langueDe(texte), source: { ...source, sha256: c.snapshotSha256 } };
}
