/** Le catalogue de la TU Clausthal, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'technische-universitat-clausthal-de',
  page: 'https://www.studiengaenge.tu-clausthal.de/fileadmin/Sites/Studiengaenge/Documents/Studiengaenge/Modulhandbuecher/Neu_in_2024-25/MHB_MSc_IM_2022_15_01_2025.pdf',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les modules en anglais des masters en informatique (guide de 2021) et en fabrication intelligente (guide de 2025).',
  manque: 'Les cours des autres programmes, et les modules « deutsch oder englisch ».',
  collecter: async (acces) => coursDuCatalogue(acces, 'technische-universitat-clausthal-de'),
  ouvert: enCours,
};
export default lecteur;
