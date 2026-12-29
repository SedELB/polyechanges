/** La faculté de génie de Lund (LTH), lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'lunds-universitet-se',
  page: 'https://www.lth.se/english/study-at-lth/exchange-studies/find-exchange-courses/courses-in-engineering/',
  sessions: ['2026-3', '2027-1'],
  regle: {
    texte: 'As an engineering exchange student you can apply for courses from different programmes and levels, provided you meet the prerequisites.',
    url: 'https://www.lth.se/english/study-at-lth/exchange-studies/find-exchange-courses/courses-in-engineering/',
  },
  portee: 'Tous les cours de la faculté de génie (LTH) marqués comme convenant aux étudiants en échange en 2026-2027, donnés en anglais.',
  manque: 'Les autres facultés de l’université ne sont pas lues. Certains cours ne se donnent en anglais que sur demande : la page du cours le dit.',
  collecter: async (acces) => coursOuverts(acces, 'lunds-universitet-se', ['2026-3', '2027-1']),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
