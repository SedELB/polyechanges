/** IMT Mines Albi, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'imt-mines-albi-fr',
  page: 'https://www.imt-mines-albi.fr/en',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: null,
  portee: 'Les unités d’enseignement 2026-2027 du registre public de l’école dont la langue est annoncée, en français ou en anglais.',
  manque: 'Le registre ne dit pas si un cours est ouvert aux étudiants en échange. Un cours sans langue annoncée n’est pas proposé.',
  collecter: async (acces) => coursDuCatalogue(acces, 'imt-mines-albi-fr'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
