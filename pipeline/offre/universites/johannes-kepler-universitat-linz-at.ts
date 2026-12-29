/** Johannes Kepler Universität Linz, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'johannes-kepler-universitat-linz-at',
  page: 'https://www.jku.at/en/degree-programs/international-students/exchange-students/courses/',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Most of the academic degree programs at the JKU include a wide range of courses taught in English.',
    url: 'https://www.jku.at/en/degree-programs/international-students/exchange-students/courses/',
  },
  portee: 'Les cours des programmes en vigueur dans le guide des études, donnés en anglais.',
  manque: 'Le guide ne dit ni la session ni si le cours est ouvert aux étudiants en échange.',
  collecter: async (acces) => coursDuCatalogue(acces, 'johannes-kepler-universitat-linz-at'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
