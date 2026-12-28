/** Chulalongkorn University : les recueils anglais de la Faculté de génie, lus dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

const lecteur: LecteurOffre = {
  universite: 'chulalongkorn-university-th',
  page: 'https://ee.eng.chula.ac.th/wp-content/uploads/2023/03/BT-2020-041163-4.pdf',
  catalogue: { annees: 'Faculté de génie, 2015 à 2022' },
  sessions: [],
  regle: {
    texte: 'These courses are tentative and seatings are subject to availability. You may contact our office for an updated course listing prior to the intended semester.',
    url: 'http://www.ise.eng.chula.ac.th/globalization/exchange-program',
  },
  portee: 'Les recueils en anglais de la Faculté de génie, bac et cycles supérieurs, tous départements : celui de 2020, et ceux de 2015 et de 2022 pour les cours qu’il n’a pas.',
  manque:
    'Les recueils ne disent ni la session ni la langue. Un étudiant en échange en génie suit les cours de l’école internationale (ISE), donnés en anglais : elle envoie sa liste à jour avant la session. Les autres facultés n’ont pas de recueil commun.',
  collecter: async (acces) => coursDuCatalogue(acces, 'chulalongkorn-university-th'),
  ouvert: estUnCours,
};
export default lecteur;
