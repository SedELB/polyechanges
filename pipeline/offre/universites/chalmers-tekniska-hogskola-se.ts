/** Chalmers, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'chalmers-tekniska-hogskola-se',
  page: 'https://www.chalmers.se/en/education/study-at-chalmers/exchange-studies/',
  sessions: ['2026-2027'],
  regle: {
    texte: 'Use the filter to find courses taught in English that are open to exchange students by selecting “Open to exchange students”',
    url: 'https://www.chalmers.se/en/education/study-at-chalmers/exchange-studies/',
  },
  portee: 'Tous les plans de cours 2026-2027 que l’université marque « Open for exchange students », donnés en anglais.',
  manque: 'La période de chaque cours n’est pas reprise : elle est sur sa page. Les préalables aussi.',
  collecter: async (acces) => coursOuverts(acces, 'chalmers-tekniska-hogskola-se', ['2026-2027']),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
