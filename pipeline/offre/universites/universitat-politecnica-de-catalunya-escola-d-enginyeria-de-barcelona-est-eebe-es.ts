/** EEBE, l'école d'ingénieurs de Barcelone Est (UPC), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];

const lecteur: LecteurOffre = {
  universite: 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es',
  page: 'https://eebe.upc.edu/ca/mobilitat/incoming/documentacio/en_academic-offer-autumn.pdf',
  sessions: SESSIONS,
  regle: { texte: 'INTERNATIONAL STUDY OFFER AT EEBE', url: 'https://eebe.upc.edu/ca/mobilitat/incoming/documentacio/en_academic-offer-autumn.pdf' },
  portee: 'Les deux listes officielles de l’école pour les étudiants en échange : automne 2026 et printemps 2027.',
  manque: 'Pas de crédits ni de description : les listes ne les donnent pas, et les guides de cours sont interdits aux lecteurs automatiques.',
  collecter: async (acces) => coursOuverts(acces, 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
