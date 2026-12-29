/** FIB, l'école d'informatique de Barcelone (UPC), lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const SESSIONS = ['2026-3', '2027-1'];
const CATALOGUE = 'https://mobility.fib.upc.edu/course_catalogue/';

const lecteur: LecteurOffre = {
  universite: 'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es',
  page: CATALOGUE,
  sessions: SESSIONS,
  regle: { texte: 'Application Process for Exchange Students', url: CATALOGUE },
  portee: 'Les cours en anglais du catalogue officiel pour les étudiants en échange, bacs et masters, avec leur semestre et leurs crédits.',
  manque: 'Les places de chaque cours changent chaque jour et ne sont pas reprises. Le bac en bio-informatique, réservé à certaines ententes, est écarté.',
  collecter: async (acces) => coursOuverts(acces, 'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es', SESSIONS),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
