/** ENSEEIHT (Toulouse INP), lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
const PAGE = 'https://www.inp-toulouse.fr/en/international/international-students/training.html';

const lecteur: LecteurOffre = {
  universite: 'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr',
  page: PAGE,
  sessions: SESSIONS,
  regle: { texte: 'Exchange students have access to engineering courses only', url: PAGE },
  langue: { texte: 'All these courses are taught in French', url: PAGE },
  portee: 'Les unités d’enseignement des trois diplômes d’ingénieur, avec leurs crédits et leurs matières.',
  manque: 'Un étudiant en échange choisit un seul département et une seule année, et suit l’unité entière pour en avoir les crédits. Le français B1 est demandé.',
  collecter: async (acces) => coursOuverts(acces, 'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr', SESSIONS),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
