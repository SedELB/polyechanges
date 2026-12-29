/** L'offre de l'école d'informatique de Málaga, lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universidad-de-malaga-es',
  page: 'https://www.uma.es/media/files/ETSII_ErasmusGuide_2026-27.pdf',
  sessions: SESSIONS,
  regle: { texte: 'You will find descriptions of all the courses taught in English at our School during the academic year 2026-2027.', url: 'https://www.uma.es/media/files/ETSII_ErasmusGuide_2026-27.pdf' },
  portee: 'Tous les cours en anglais de l’école d’informatique, du guide 2026-2027 pour les étudiants en échange.',
  manque: 'Les cours des autres écoles de l’université.',
  collecter: async (acces) => coursOuverts(acces, 'universidad-de-malaga-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
