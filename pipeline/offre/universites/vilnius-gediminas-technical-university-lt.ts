/** VILNIUS TECH, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'vilnius-gediminas-technical-university-lt',
  page: 'https://vilniustech.lt/en/international-students/exchange-students/semester-year-exchange-studies-at-vilnius-tech/courses-taught-in-english-autumn-semester/',
  sessions: ['2026-3', '2027-1'],
  regle: {
    texte: 'Courses taught in English for 2026-2027 Autumn Semester',
    url: 'https://vilniustech.lt/en/international-students/exchange-students/semester-year-exchange-studies-at-vilnius-tech/courses-taught-in-english-autumn-semester/',
  },
  portee: 'Les listes officielles pour les étudiants en échange, onze facultés, automne 2026 et printemps 2027.',
  manque: 'L’université ne dit pas si un étudiant de bac peut prendre un cours de maîtrise : ils sont marqués « cycle supérieur ».',
  collecter: async (acces) => coursOuverts(acces, 'vilnius-gediminas-technical-university-lt', ['2026-3', '2027-1']),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
