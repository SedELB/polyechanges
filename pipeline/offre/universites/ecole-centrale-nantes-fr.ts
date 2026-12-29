/** Centrale Nantes, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2025-3', '2026-1', '2026-3', '2027-1'];
const PAGE = 'https://www.ec-nantes.fr/study-at-centrale-nantes/international-study-programmes/exchange-study-programme-bsc-courses';

const lecteur: LecteurOffre = {
  universite: 'ecole-centrale-nantes-fr',
  page: PAGE,
  sessions: SESSIONS,
  regle: {
    texte: 'Exchange semester/year courses taught in English are available to choose from our second or third year (B2 or B3) Bachelor of Science in Engineering programme',
    url: PAGE,
  },
  portee: 'Les cours des programmes ouverts aux étudiants en échange : les deux dernières années du bac en génie, sept masters en anglais et les options d’ingénieur en français.',
  manque: 'Tous les cours doivent venir d’un seul programme. Les options d’ingénieur demandent quatre années d’études déjà faites. Le bac en génie suit encore le syllabus de 2025-2026.',
  collecter: async (acces) => coursOuverts(acces, 'ecole-centrale-nantes-fr', SESSIONS),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
