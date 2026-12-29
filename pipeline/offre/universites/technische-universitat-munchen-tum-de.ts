/** TUM, lue dans le corpus. */
import { coursDuCatalogue } from '../catalogue.js';
import { comprehensible, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

/** Les codes que la page d'échange de la faculté d'informatique ferme, et ceux du campus de Heilbronn. */
const FERMES = /^IN[58]\d{3}|^[A-Z]{2,3}HN\d/;

const lecteur: LecteurOffre = {
  universite: 'technische-universitat-munchen-tum-de',
  page: 'https://www.cit.tum.de/en/cit/international/studies/incoming/informatics/',
  catalogue: { annees: '2026-2027' },
  sessions: [],
  regle: {
    texte: 'Courses with module codes IN5xxx, IN8xxx, xxHNxxxx/xxxHNxxxx and lectures with limited capacities are not available to exchange students.',
    url: 'https://www.cit.tum.de/en/cit/international/studies/incoming/informatics/',
  },
  portee: 'Les modules de l’interface publique de l’université donnés en anglais, bac et maîtrise.',
  manque: 'L’interface ne dit pas si un module est ouvert aux étudiants en échange. 60 % des crédits viennent en général du département d’accueil.',
  collecter: async (acces) => coursDuCatalogue(acces, 'technische-universitat-munchen-tum-de'),
  ouvert: (c) => enCours(c) && comprehensible(c) && !FERMES.test(c.id),
};
export default lecteur;
