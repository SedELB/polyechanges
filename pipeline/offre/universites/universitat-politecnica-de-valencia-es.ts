/** Université polytechnique de Valence, lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
const PAGE = 'https://www.upv.es/entidades/sint/informacion-academica/';

const lecteur: LecteurOffre = {
  universite: 'universitat-politecnica-de-valencia-es',
  page: PAGE,
  sessions: SESSIONS,
  regle: {
    texte: 'Los estudiantes de intercambio se matriculan en las mismas asignaturas que nuestros estudiantes UPV',
    url: PAGE,
  },
  portee: 'La liste officielle des cours en anglais pour 2026-2027, toutes écoles.',
  manque: 'Pas de description. La plupart des crédits se prennent dans l’école d’accueil, et certains programmes limitent les places (informatique, logiciel, masters).',
  collecter: async (acces) => coursOuverts(acces, 'universitat-politecnica-de-valencia-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
