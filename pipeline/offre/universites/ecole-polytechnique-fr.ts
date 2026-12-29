/** École Polytechnique, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'ecole-polytechnique-fr',
  page: 'https://programmes.polytechnique.edu/en/exchange-programs/international-academic-exchange-program/program-details',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Please note that access to Master of Science and Technology courses is limited to a maximum of 1 course per period and is subject to approval by the Master\'s coordinator.',
    url: 'https://programmes.polytechnique.edu/en/exchange-programs/international-academic-exchange-program/program-details',
  },
  portee: 'Toutes les unités d’enseignement 2026-2027 du registre public de l’école, en français ou en anglais.',
  manque: 'La plupart des cours ont des places limitées. Un cours sans langue annoncée n’est pas proposé.',
  collecter: async (acces) => coursDuCatalogue(acces, 'ecole-polytechnique-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
