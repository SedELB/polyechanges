/** Le catalogue de l'école d'informatique de Madrid (UPM), lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es',
  page: 'https://emse.fi.upm.es/master-oficial-en-ingenieria-del-software-emse-plan-de-estudios/',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les cours en anglais du master en génie logiciel (EMSE), 2026-2027.',
  manque: 'La liste pour les étudiants en échange est sur un site interdit aux lecteurs automatiques.',
  collecter: async (acces) => coursDuCatalogue(acces, 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es'),
  ouvert: enCours,
};
export default lecteur;
