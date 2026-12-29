/** KTH, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

/** « DD3305 », « FDD3001 » : un cours de doctorat, d'après la page d'échange. */
const DOCTORAT = /^(?:[A-ZÅÄÖ]{2}3|F[A-ZÅÄÖ]{2}3)/;

const lecteur: LecteurOffre = {
  universite: 'kungliga-tekniska-hogskolan-kth-se',
  page: 'https://www.kth.se/en/studies/exchange/general/courses/course-selection-for-exchange-students-1.455772',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Course codes starting with the digit “3” are PhD-courses and not available for exchange students.',
    url: 'https://www.kth.se/en/studies/exchange/general/courses/course-selection-for-exchange-students-1.455772',
  },
  portee: 'Les cours que les pages officielles annoncent en anglais en 2026 ou en 2027, bac et maîtrise.',
  manque: 'La page d’un cours ne dit pas s’il est ouvert aux étudiants en échange. La majorité des crédits doit venir du domaine de l’entente, et l’architecture suit un plan fixe.',
  collecter: async (acces) => coursDuCatalogue(acces, 'kungliga-tekniska-hogskolan-kth-se'),
  ouvert: (c) => enCours(c) && comprehensible(c) && !DOCTORAT.test(c.id),
};
export default lecteur;
