/** ULB, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be',
  page: 'https://www.ulb.be/en/exchange-students',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Tous les cours 2026-2027 des programmes de bachelier et de master de l’université, en français ou en anglais. Le département est le code de discipline du cours.',
  manque: 'La page d’un cours ne dit pas s’il est ouvert aux étudiants en échange : l’École polytechnique valide le choix.',
  collecter: async (acces) => coursDuCatalogue(acces, 'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
