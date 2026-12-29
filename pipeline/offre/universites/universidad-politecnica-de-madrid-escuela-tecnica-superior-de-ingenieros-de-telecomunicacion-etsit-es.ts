/** L'offre de l'école de télécommunications de Madrid (UPM), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es',
  page: 'https://www.etsit.upm.es/internacional/estudiantes-extranjeros/que-asignaturas-puedo-cursar/courses-given-in-english-at-etsit-upm.html',
  sessions: SESSIONS,
  regle: { texte: 'COURSES given in English at ETSIT-UPM', url: 'https://www.etsit.upm.es/internacional/estudiantes-extranjeros/que-asignaturas-puedo-cursar/courses-given-in-english-at-etsit-upm.html' },
  portee: 'Tous les cours en anglais de la liste de l’école pour les étudiants étrangers.',
  manque: 'La liste n’est pas datée, et certains guides de cours sont plus anciens. Les places sont limitées dans plusieurs masters.',
  collecter: async (acces) => coursOuverts(acces, 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
