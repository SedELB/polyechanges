/** Les universités européennes, lues dans le corpus : un étudiant de Poly y suit des cours en anglais ou en français. */
import type { Base } from '../corpus/construire.js';
import { estUnCours } from './catalogue.js';
import { enOffre, lireCorpus, ouvrirCorpus } from './corpus.js';
import type { Acces, CoursOffre } from './lecteur.js';

/** Mémoires, stages et projets de fin d'études, dans les mots des écoles d'Europe. */
const HORS_COURS = /\b(?:clinical practice|practical training|stages?|m[ée]moire|th[èe]se|projet de fin d.[ée]tudes|TFE|PFE|soutenance|degree project|master'?s? project|thesis|examensarbete|bachelorarbeit|masterarbeit|diplom(?:a|arbeit)|final work|doctoral|dissertation|mobilit[ée]|ann[ée]e de c[ée]sure)\b/i;
export const enCours = (c: CoursOffre): boolean => estUnCours(c) && !HORS_COURS.test(c.titre);
/** En anglais ou en français, d'après la page du cours. */
export const comprehensible = (c: CoursOffre): boolean => c.anglais || c.francais === true;

/**
 * Les cours que l'université dit elle-même ouverts aux étudiants en échange. Avec des sessions, seulement ceux qui s'y
 * donnent ; avec « 2026-2027 », ceux de l'année, sans dire quand.
 */
export function lireOuverts(db: Base, universite: string, sessions: readonly string[]): { cours: CoursOffre[]; consulteLe: string } {
  const annee = sessions.some((s) => s.length > 6);
  const { cours, consulteLe } = lireCorpus(db, universite, annee ? null : sessions);
  return { cours: cours.filter((c) => c.ouvertEchange === true).map((c) => enOffre(c, { lien: c.source, ...(annee && { sessions: [...sessions] }) })), consulteLe };
}
export function coursOuverts(acces: Pick<Acces, 'dater'>, universite: string, sessions: readonly string[]): CoursOffre[] {
  const db = ouvrirCorpus();
  try {
    const { cours, consulteLe } = lireOuverts(db, universite, sessions);
    if (consulteLe) acces.dater(consulteLe);
    return cours;
  } finally {
    db.close();
  }
}
