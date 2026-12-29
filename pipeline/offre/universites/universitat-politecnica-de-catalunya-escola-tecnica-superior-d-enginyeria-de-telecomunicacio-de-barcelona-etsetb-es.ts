/** ETSETB, l'école de télécommunications de Barcelone (UPC), lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es',
  page: 'https://telecos.upc.edu/en/mobility/foreign-students',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les cours des trois masters donnés en anglais : télécommunications avancées, cybersécurité, semi-conducteurs.',
  manque: 'La liste des cours ouverts aux échanges est sur un site interdit aux lecteurs automatiques. Pas de description.',
  collecter: async (acces) => coursDuCatalogue(acces, 'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es'),
  ouvert: enCours,
};
export default lecteur;
