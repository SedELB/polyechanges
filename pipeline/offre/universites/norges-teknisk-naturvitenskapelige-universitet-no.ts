/** NTNU, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'norges-teknisk-naturvitenskapelige-universitet-no',
  page: 'https://www.ntnu.edu/studies/exchange/courses',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Exchange students coming to NTNU are allowed to take courses in different departments/ faculties.',
    url: 'https://www.ntnu.edu/studies/faq-exchange',
  },
  portee: 'Tous les cours 2026-2027 de la liste officielle donnés en anglais.',
  manque: 'La page d’un cours ne dit pas toujours s’il est ouvert aux étudiants en échange. Les cours viennent de la ville choisie, et la maîtrise demande en général un bac terminé.',
  collecter: async (acces) => coursDuCatalogue(acces, 'norges-teknisk-naturvitenskapelige-universitet-no'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
