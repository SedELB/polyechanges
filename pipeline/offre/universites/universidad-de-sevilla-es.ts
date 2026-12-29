/** L'offre de l'école d'ingénieurs de Séville (ETSI), lue dans le corpus. */
import { coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

/** La liste vaut pour l'année ; elle ne donne pas le semestre de chaque cours. */
const SESSIONS = ['2026-2027'];

const lecteur: LecteurOffre = {
  universite: 'universidad-de-sevilla-es',
  page: 'https://etsi.us.es/sites/default/files/2026-03/listado-asignaturas-en-ingles_2026-27jjmf20260311.pdf',
  sessions: SESSIONS,
  regle: { texte: 'If you intend to attend courses taught exclusively in English, a B1 level English certificate is required instead.', url: 'https://etsi.us.es/en/international-mobility/international-students' },
  portee: 'Tous les cours en anglais de l’école d’ingénieurs (ETSI), de sa liste 2026-2027.',
  manque: 'Les cours en espagnol, et ceux des autres écoles, dont celle d’informatique.',
  collecter: async (acces) => coursOuverts(acces, 'universidad-de-sevilla-es', SESSIONS),
  ouvert: enCours,
};
export default lecteur;
