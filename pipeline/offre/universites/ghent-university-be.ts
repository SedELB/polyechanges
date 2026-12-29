/** Ghent University, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'ghent-university-be',
  page: 'https://www.ugent.be/en/programmes/exchange',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Les fiches 2026-2027 des cours donnés en anglais dans les programmes publiés en anglais.',
  manque: 'La fiche ne dit pas si le cours est ouvert aux étudiants en échange : la faculté d’accueil valide le choix.',
  collecter: async (acces) => coursDuCatalogue(acces, 'ghent-university-be'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
