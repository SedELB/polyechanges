/** Le catalogue des Mines de Saint-Étienne, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

/** Des cases à remplir du programme, et les cours donnés par l'EM Lyon. */
const CASE_VIDE = /^(?:divers|elective \d|elective 3A|workshop$)|\(emlyon\)/i;

const lecteur: LecteurOffre = {
  universite: 'mines-saint-etienne-fr',
  page: 'https://syllabus.emse.fr/cycle/ISMIN',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Toutes les unités des deux cycles d’ingénieur, ISMIN et ICM.',
  manque: 'Les crédits, que l’école ne publie presque jamais à ce niveau.',
  collecter: async (acces) => coursDuCatalogue(acces, 'mines-saint-etienne-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c) && !CASE_VIDE.test(c.titre),
};
export default lecteur;
