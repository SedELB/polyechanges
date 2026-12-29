/** Le catalogue du KIT, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'karlsruher-institut-fur-technologie-de',
  page: 'https://www.informatik.kit.edu/downloads/stud/88-979-H-2025_v1_2026-09-09_en.pdf',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les modules en anglais du guide du master en informatique, hiver 2026-2027.',
  manque: 'Les cours des autres facultés et les modules en allemand.',
  collecter: async (acces) => coursDuCatalogue(acces, 'karlsruher-institut-fur-technologie-de'),
  ouvert: enCours,
};
export default lecteur;
