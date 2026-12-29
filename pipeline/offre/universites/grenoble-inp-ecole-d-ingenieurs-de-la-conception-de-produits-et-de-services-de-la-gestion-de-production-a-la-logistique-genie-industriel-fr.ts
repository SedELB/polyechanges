/** Génie industriel (Grenoble INP), lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr',
  page: 'https://genie-industriel.grenoble-inp.fr/en/studies/international-exchange-programmes',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les cours des syllabus de semestre de l’école, en français ou en anglais.',
  manque: 'La liste des cours pour les étudiants en échange que publie l’école date de 2020-2021 : elle n’a pas été reprise.',
  collecter: async (acces) => coursDuCatalogue(acces, 'grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
