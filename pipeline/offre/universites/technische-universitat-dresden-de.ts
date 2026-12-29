/** Le catalogue de la TU Dresden, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'technische-universitat-dresden-de',
  page: 'https://tu-dresden.de/ing/informatik/ressourcen/dateien/cms/ordnungen-1/ModuleDescriptions_EN.pdf',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les modules en anglais du master Computational Modeling and Simulation.',
  manque: 'Les cours des autres programmes, et les modules « German or English ».',
  collecter: async (acces) => coursDuCatalogue(acces, 'technische-universitat-dresden-de'),
  ouvert: enCours,
};
export default lecteur;
