/** Trinity College Dublin, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'trinity-college-dublin-ie',
  page: 'https://www.tcd.ie/students/orientation/visiting-exchange/module-enrolment.php',
  sessions: ['2026-3', '2027-1'],
  regle: {
    texte: 'Undergraduate visiting students may take up to one Trinity Elective per semester.',
    url: 'https://www.tcd.ie/students/orientation/visiting-exchange/module-enrolment.php',
  },
  portee: 'Le répertoire officiel des modules 2026-2027 pour les étudiants en visite, une liste par école.',
  manque: 'Les écoles qui ne donnent pas les crédits dans leur liste manquent (lettres classiques, psychologie en partie). Certaines réservent leurs modules aux étudiants de la discipline : la liste de l’école le dit.',
  collecter: async (acces) => coursOuverts(acces, 'trinity-college-dublin-ie', ['2026-3', '2027-1']),
  ouvert: (c) => enCours(c),
};
export default lecteur;
