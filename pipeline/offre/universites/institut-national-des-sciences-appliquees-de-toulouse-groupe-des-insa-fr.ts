/** INSA Toulouse, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr',
  page: 'https://www.insa-toulouse.fr/en/international-en/come-study-at-insa/',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les enseignements en français des trois premières années et de toutes les spécialités.',
  manque: 'L’école demande de choisir des cours scientifiques d’un seul département et d’une seule année. Ses cours en anglais sont dans une brochure à part, qui n’a pas été lue. Les crédits manquent pour la plupart des cours.',
  collecter: async (acces) => coursDuCatalogue(acces, 'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
