/** UCLouvain, lue dans le corpus. */
import { comprehensible, coursOuverts, enCours } from '../europe.js';
import type { LecteurOffre } from '../lecteur.js';

/** Ceux que la page de l'École polytechnique de Louvain ferme aux étudiants en échange. */
const FERMES = /^(?:LINFO1001|LEPL15\d\d|LGCIV201[12]|LELME(?:200[23]|2240)|LCPME\d+|LLSMS(?:2066|2080|2109|211[126])|LCEMS(?:2108|2114)|LBRAL2102|LFSA2351)$/;

const lecteur: LecteurOffre = {
  universite: 'universite-catholique-de-louvain-be',
  page: 'https://uclouvain.be/fr/facultes/epl/exchange-courses-available',
  sessions: ['2026-3', '2027-1'],
  regle: {
    texte: 'LINFO1001, LEPL15xx, LGCIV2011, LGCIV2012, LELME2002, LELME2003, LELME2240 are not open to exchange students',
    url: 'https://uclouvain.be/fr/facultes/epl/exchange-courses-available',
  },
  portee: 'Toutes les unités d’enseignement 2026-2027 que les pages de programme disent « Open to incoming exchange students », en anglais ou en français, moins celles que l’École polytechnique ferme.',
  manque: 'Hors de l’École polytechnique, deux cours au plus par session. L’entente avec l’université peut fermer d’autres cours.',
  collecter: async (acces) => coursOuverts(acces, 'universite-catholique-de-louvain-be', ['2026-3', '2027-1']),
  ouvert: (c) => enCours(c) && comprehensible(c) && !FERMES.test(c.id),
};
export default lecteur;
