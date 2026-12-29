/** Eurecom, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2025-3', '2026-1'];

const lecteur: LecteurOffre = {
  universite: 'eurecom-fr',
  page: 'https://www.eurecom.fr/en/teaching/engineering-studies-exchange-students/cursus-6-12-month/cursus-6-12-month',
  sessions: SESSIONS,
  regle: {
    texte: 'Cursus 6-12 month',
    url: 'https://www.eurecom.fr/en/teaching/engineering-studies-exchange-students/cursus-6-12-month/cursus-6-12-month',
  },
  portee: 'Les cours du cursus de 6 à 12 mois que l’école ouvre aux étudiants en échange, avec leurs crédits, automne 2025 et printemps 2026.',
  manque: 'La liste de 2026-2027 n’est pas encore publiée. Tous les cours sont de cycle supérieur.',
  collecter: async (acces) => coursOuverts(acces, 'eurecom-fr', SESSIONS),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
