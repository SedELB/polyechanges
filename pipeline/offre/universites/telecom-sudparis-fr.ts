/** Le catalogue de Télécom SudParis, lu dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'telecom-sudparis-fr',
  page: 'https://www.telecom-sudparis.eu/en/formation/masters-of-science/',
  catalogue: {},
  sessions: [],
  regle: null,
  portee: 'Les cours de trois Masters of Science : réseaux, analyse de données, électronique et optique.',
  manque: 'Les cours du programme d’ingénieur : leurs fiches ne se lisent pas sans ouvrir une session.',
  collecter: async (acces) => coursDuCatalogue(acces, 'telecom-sudparis-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
