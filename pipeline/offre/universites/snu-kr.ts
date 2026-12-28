/** Seoul National University : les recueils officiels des cours, tous départements, lus dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

/** Les unités que la page d'échange ferme à un étudiant de bac en génie. */
const FERMEES = /^(?:(?:Preliminary )?Medicine|(?:Integrated )?Dentistry|Dental Science|Business Administration|Executive MBA)$/;

const lecteur: LecteurOffre = {
  universite: 'snu-kr',
  page: 'https://www.snu.ac.kr/academics/undergraduate/curriculum',
  catalogue: { annees: '2024' },
  sessions: [],
  regle: {
    texte:
      'Students can, however, take other unrestricted courses from different colleges and departments. […] College of Business Administration is restricted to students who are currently majoring in business or economics at home university. […] College of Medicine is NO longer available to exchange students. […] School of Dentistry is open only to graduate students',
    url: 'https://oga.snu.ac.kr/students/incoming/exchange-program/',
  },
  portee: 'Les recueils officiels de 2024, bac et cycles supérieurs, tous départements. Chaque cours donne la page du recueil qui le décrit.',
  manque:
    'Les recueils ne disent ni la session, ni la langue, ni si le cours est ouvert aux étudiants en échange. L’horaire de chaque session est derrière une file d’attente, qui n’est pas contournée. La médecine, la médecine dentaire et la gestion, fermées par la page d’échange, ne sont pas proposées.',
  // « Dept. of Physics » et « Department of Physics » : le même nom, sans son début.
  collecter: async (acces) => coursDuCatalogue(acces, 'snu-kr', (c) => ({ departement: c.departement.replace(/^(?:Dept\.|Department) ?of /, '') })),
  ouvert: (c) => estUnCours(c) && !FERMEES.test(c.departement),
};
export default lecteur;
