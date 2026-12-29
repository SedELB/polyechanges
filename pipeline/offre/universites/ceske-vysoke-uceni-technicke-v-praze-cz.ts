/** ČVUT, Prague, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'ceske-vysoke-uceni-technicke-v-praze-cz',
  page: 'https://international.cvut.cz/students/incoming-students/erasmus-and-exchange/courses-for-ee-students-prospectus/',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Les cours donnés en anglais en 2026-2027 dans les listes complètes des huit facultés.',
  manque: 'Les listes ne disent pas si un cours est ouvert aux étudiants en échange ; la page de l’université mène au catalogue de l’échange. Au génie mécanique, la moitié des crédits doit venir de la faculté.',
  collecter: async (acces) => coursDuCatalogue(acces, 'ceske-vysoke-uceni-technicke-v-praze-cz'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
