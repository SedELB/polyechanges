/** L'offre de l'école industrielle de Madrid (UPM), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es',
  page: 'https://www.industriales.upm.es/internacional/incoming/courses-taught-in-english/',
  sessions: SESSIONS,
  regle: { texte: 'Docencia impartida en inglés', url: 'https://www.industriales.upm.es/internacional/incoming/courses-taught-in-english/' },
  portee: 'Tous les cours en anglais de la liste de l’école pour les étudiants étrangers.',
  manque: 'La liste n’est pas datée : les guides de cours vont de 2022 à 2025.',
  collecter: async (acces) => coursOuverts(acces, 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
