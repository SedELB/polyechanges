/**
 * Une université qui ne dit pas quels cours elle ouvre aux échanges : le site montre son catalogue, lu dans le corpus, avec un
 * avis. Ce que sa page d'échange ferme n'est pas montré.
 */
import type { Base } from '../corpus/construire.js';
import { enOffre, lireCorpus, ouvrirCorpus } from './corpus.js';
import type { Acces, CoursOffre } from './lecteur.js';

/** Pas des cours à suivre pendant un échange : mémoires, stages, projets de fin d'études, examens de synthèse, formation d'officier. */
const HORS_COURS = new RegExp(
  [
    String.raw`\b(?:thes[ie]s|dissertations?|internships?|clerkships?|practicums?|BTP|R\.O\.T\.C)\b`,
    String.raw`\b(?:independent|individual) stud(?:y|ies)\b`,
    String.raw`\breading and research\b`,
    String.raw`\b(?:qualifying|comprehensive) examination`,
    String.raw`\b(?:teaching practice|student teaching)\b`,
    String.raw`\b(?:industrial|practical|field) training\b|\bindustrial attachment\b`,
    String.raw`\b(?:dual degree|stage|R ?& ?D|mini|senior|final year|capstone|graduation|academic|research|pre-?master|b\. ?tech\.|m\. ?tech\.)[ -]projects?\b`,
    String.raw`^project(?: at external organi[sz]ation)?(?:[ -](?:\d|[IV]+)\b)?(?: *\(.*\))?$`,
  ].join('|'),
  'i',
);

export const estUnCours = (c: CoursOffre): boolean => c.credits !== 0 && !HORS_COURS.test(c.titre);

/** Tous les cours de l'université, chacun avec la page officielle qui le décrit. */
export function enCatalogue(db: Base, universite: string, change: (c: CoursOffre) => Partial<CoursOffre> = () => ({})): { cours: CoursOffre[]; consulteLe: string } {
  const { cours, consulteLe } = lireCorpus(db, universite, null);
  return { cours: cours.map((c) => enOffre(c, { lien: c.source, ...change(c) })), consulteLe };
}

export function coursDuCatalogue(acces: Pick<Acces, 'dater'>, universite: string, change?: (c: CoursOffre) => Partial<CoursOffre>): CoursOffre[] {
  const db = ouvrirCorpus();
  try {
    const { cours, consulteLe } = enCatalogue(db, universite, change);
    if (consulteLe) acces.dater(consulteLe);
    return cours;
  } finally {
    db.close();
  }
}
