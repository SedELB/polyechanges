/** Ensimag (Grenoble INP), lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr',
  page: 'https://ensimag.grenoble-inp.fr/en/study-at-ensimag/exchange-students',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les cours des syllabus de semestre de l’école, en français ou en anglais.',
  manque: 'L’école demande de choisir un seul programme et une seule année, avec 20 % de cours d’un autre programme au plus. Elle ne publie pas de liste des cours ouverts.',
  collecter: async (acces) => coursDuCatalogue(acces, 'grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
