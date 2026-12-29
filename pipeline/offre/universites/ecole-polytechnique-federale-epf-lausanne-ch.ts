/** EPFL, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'ecole-polytechnique-federale-epf-lausanne-ch',
  page: 'https://edu.epfl.ch/studyplan/en',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'You are allowed to take courses at both Bachelor and Master level regardless of your current level; however, you must ensure that you meet the prerequisites mentioned in the course description in order to be able to follow a course.',
    url: 'https://www.epfl.ch/education/international/en/coming-to-epfl/semester-courses/faq/',
  },
  portee: 'Toutes les fiches de cours 2026-2027 du site officiel, bac, maîtrise et doctorat, en anglais ou en français.',
  manque: 'La fiche ne dit pas si le cours est ouvert aux étudiants en échange. La majorité des crédits doit venir de la section d’accueil, et les cours à places limitées sont en général fermés.',
  collecter: async (acces) => coursDuCatalogue(acces, 'ecole-polytechnique-federale-epf-lausanne-ch'),
  ouvert: (c) => enCours(c) && comprehensible(c),
};
export default lecteur;
