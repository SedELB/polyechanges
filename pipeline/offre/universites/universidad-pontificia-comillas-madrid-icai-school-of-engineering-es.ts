/** L'offre d'échange de l'ICAI (Comillas), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es',
  page: 'https://apps.icai.comillas.edu/exchange/',
  sessions: SESSIONS,
  regle: { texte: 'Browse the following courses that are open to international students at the Comillas ICAI School of Engineering.', url: 'https://apps.icai.comillas.edu/exchange/' },
  portee: 'Tous les cours en anglais de la liste 2026-2027 pour les étudiants en échange.',
  manque: 'Les cours donnés seulement en espagnol. Certains cours demandent une autorisation : elle est écrite sur la fiche.',
  collecter: async (acces) => coursOuverts(acces, 'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es', SESSIONS),
  ouvert: (c) => c.anglais && enCours(c),
};
export default lecteur;
