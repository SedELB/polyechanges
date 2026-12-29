/** Politecnico di Torino, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'politecnico-di-torino-it',
  page: 'https://www.polito.it/en/education/international-students/exchange-students',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Define the complete Learning Agreement composed by at least 18 ECTS per semester from the PoliTO degree course of application (Italian language course credits excluded) + additional credits either belonging to the same degree course or the entire course catalogue for a maximum of 36 credits per semester.',
    url: 'https://www.polito.it/sites/default/files/2026-05/IN_grf_26_27_step3_parte2_fall.pdf',
  },
  portee: 'Les cours 2026-2027 des programmes de licence et de master, donnés en anglais.',
  manque: 'La fiche ne dit pas si le cours est ouvert aux étudiants en échange. Au moins 18 crédits par session viennent du programme de l’entente.',
  collecter: async (acces) => coursDuCatalogue(acces, 'politecnico-di-torino-it'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
