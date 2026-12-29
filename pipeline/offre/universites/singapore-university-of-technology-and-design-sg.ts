/** Singapore University of Technology and Design : toutes les pages de cours du site, lues dans le corpus. */
import { coursDuCatalogue, estUnCours } from '../catalogue.js';
import type { LecteurOffre } from '../lecteur.js';

const GUIDE = 'https://www.sutd.edu.sg/exchange/inbound-exchange-guide/';

const lecteur: LecteurOffre = {
  universite: 'singapore-university-of-technology-and-design-sg',
  page: 'https://www.sutd.edu.sg/education/undergraduate/courses/',
  // Le « Subject Catalogue for Exchange Students », tel que le guide en donne l'adresse.
  catalogue: { verifier: 'https://bit.ly/SUTDsubjcatalogue' },
  sessions: [],
  regle: {
    texte:
      'ASD subjects are only available to exchange students from Aalto University, Auckland University of Technology, Czech Technical University in Prague, IE University, Shanghai Jiao Tong University, Technical University of Crete, Technical University of Munich (TUM), The Swiss Federal Institute of Technology Lausanne (EPFL), University of Auckland, University of Newcastle, University of Seoul, University of Technology Sydney and Zhejiang University. […] Use Subject Catalogue for Exchange Students to research subjects taught at SUTD. It is updated from time-to-time and restrictions may apply to some subjects.',
    url: GUIDE,
  },
  langue: { texte: 'all SUTD courses are taught fully in English', url: GUIDE },
  portee: 'Toutes les pages de cours du site officiel. Chaque cours donne la sienne.',
  manque:
    'La liste des cours ouverts aux échanges est un classeur en ligne que le serveur interdit de lire automatiquement (robots.txt) : le site en donne le lien. Les cours d’architecture (codes 20), que le guide réserve à d’autres universités partenaires, ne sont pas proposés.',
  collecter: async (acces) => coursDuCatalogue(acces, 'singapore-university-of-technology-and-design-sg', () => ({ anglais: true })),
  ouvert: (c) => estUnCours(c) && !/^20\./.test(c.id),
};
export default lecteur;
