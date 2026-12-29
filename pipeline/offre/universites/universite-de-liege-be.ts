/** Université de Liège, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'universite-de-liege-be',
  page: 'https://www.fsa.uliege.be/cms/c_3187377/en/prog-cours',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Toutes les unités d’enseignement 2026-2027 des programmes de bachelier et de master, en français ou en anglais.',
  manque: 'La fiche ne dit pas si le cours est ouvert aux étudiants en échange : le coordonnateur de la faculté valide le choix.',
  collecter: async (acces) => coursDuCatalogue(acces, 'universite-de-liege-be'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
