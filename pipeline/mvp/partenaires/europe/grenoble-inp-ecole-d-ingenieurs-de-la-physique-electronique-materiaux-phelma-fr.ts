/** Phelma (Grenoble INP) : première année PET et filières SEOC, SICOM et SEI ; syllabus de semestre puis fiches. */
import { collecterSemestres } from './grenobleInp.js';
import type { LecteurEurope } from './modele.js';

const BASE = 'https://phelma.grenoble-inp.fr/fr/formation';
const INDEX = [
  `${BASE}/1egrave-re-anneacute-e-ingeacute-nieur-pet-semestre-5`,
  `${BASE}/1egrave-re-anneacute-e-ingeacute-nieur-pet-semestre-6`,
  `${BASE}/fili-egrave-re-syst-egrave-mes-embarqu-eacute-s-et-objets-connect-eacute-s-seoc-semestre-7`,
  `${BASE}/fili-egrave-re-syst-egrave-mes-embarqu-eacute-s-et-objets-connect-eacute-s-seoc-semestre-8`,
  `${BASE}/filiegrave-re-systegrave-mes-embarqueacute-s-et-objets-connecteacute-s-seoc-semestre-9`,
  `${BASE}/fili-egrave-re-signal-image-communication-et-multim-eacute-dia-sicom-semestre-7`,
  `${BASE}/fili-egrave-re-signal-image-communication-et-multim-eacute-dia-sicom-semestre-8`,
  `${BASE}/fili-egrave-re-signal-image-communication-et-multim-eacute-dia-sicom-semestre-9`,
  `${BASE}/fili-egrave-re-syst-egrave-mes-electroniques-int-eacute-gr-eacute-s-sei-semestre-7`,
  `${BASE}/fili-egrave-re-syst-egrave-mes-electroniques-int-eacute-gr-eacute-s-sei-semestre-8`,
  `${BASE}/fili-egrave-re-syst-egrave-mes-electroniques-int-eacute-gr-eacute-s-sei-semestre-9`,
];

const lecteur: LecteurEurope = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr',
  preuveLangue: { texte: 'Étudiants en échange : niveau de français demandé pour suivre les cours (les fiches ne disent pas la langue)', url: 'https://phelma.grenoble-inp.fr/en/studies/as-an-exchange-student' },
  portee:
    'Première année PET et filières SEOC, SICOM et SEI, d’après les syllabus mis à jour en 2026 ; les fiches ne citent ni année ni langue.',
  collecter: (lire) => collecterSemestres(lire, INDEX, { anneeMin: 0, parDefaut: ['fr'] }),
};

export default lecteur;
