/** Aalto University, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'aalto-university-fi',
  page: 'https://www.aalto.fi/en/international-students/incoming-exchange-students-to-the-schools-of-technology',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Bachelor level students are allowed to select Master level courses as long as they fulfill the course specific prerequisites.',
    url: 'https://www.aalto.fi/en/international-students/incoming-exchange-students-to-the-schools-of-technology',
  },
  portee: 'Tous les cours du programme 2026-2027 dans Sisu, le registre public, donnés en anglais.',
  manque: 'Le registre ne dit pas si un cours est ouvert aux étudiants en échange. Les deux tiers des cours doivent venir d’une même école ; les arts et la gestion sont surtout fermés.',
  collecter: async (acces) => coursDuCatalogue(acces, 'aalto-university-fi'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
