/** Le catalogue de l'École polytechnique de Wrocław, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'wroclaw-university-of-science-and-technology-pl',
  page: 'https://wit.pwr.edu.pl/en/candidates/1st-cycle-studies/applied-computer-science-in-english',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les programmes en anglais de la faculté d’informatique et de télécommunications (programme 2024-2025, le plus récent).',
  manque: 'Les cours des autres facultés. La page officielle des cours pour les échanges était en maintenance.',
  collecter: async (acces) => coursDuCatalogue(acces, 'wroclaw-university-of-science-and-technology-pl'),
  ouvert: enCours,
};
export default lecteur;
