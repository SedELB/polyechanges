/** Le catalogue de CentraleSupélec, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'centralesupelec-fr',
  page: 'https://www.centralesupelec.fr/programmes/ingenieur-specialite-informatique',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les trois années de la spécialité Informatique du campus de Metz, 2026-2027.',
  manque: 'Les cours du campus de Paris-Saclay.',
  collecter: async (acces) => coursDuCatalogue(acces, 'centralesupelec-fr'),
  ouvert: enCours,
};
export default lecteur;
