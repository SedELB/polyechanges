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

function descriptionDe(c: CoursPremierSite, source: { url: string; consulteLe: string }): CoursCollecte['description'] {
  const publie = c.description?.trim() ?? '';
  if (publie.length < 20) return null;
  const texte = partieAnglaise(publie) ?? publie;
  return { texte, plan: null, langue: langueDe(texte), source: { ...source, sha256: c.snapshotSha256 } };
}
