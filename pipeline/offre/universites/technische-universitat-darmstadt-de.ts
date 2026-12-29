/** Le catalogue de la TU Darmstadt, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'technische-universitat-darmstadt-de',
  page: 'https://www.informatik.tu-darmstadt.de/media/informatik/fb20_studium/formulare_und_dokumente/ordnungen/ordnungen_cs/pruefungsordnungen_cs_2023/2023_05_11_MHB_MSC_CS.en.pdf',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les modules en anglais des masters en informatique et en intelligence artificielle (guides de 2023, en vigueur).',
  manque: 'Les cours des autres facultés, et les modules « German/English ».',
  collecter: async (acces) => coursDuCatalogue(acces, 'technische-universitat-darmstadt-de'),
  ouvert: enCours,
};
export default lecteur;
