/** Génie industriel (Grenoble INP) : informatique, données, mathématiques et gestion de projet des syllabus de semestre. */
import { collecterSemestres } from './grenobleInp.js';
import type { LecteurEurope } from './modele.js';

const BASE = 'https://genie-industriel.grenoble-inp.fr/fr/formation';
const INDEX = [
  `${BASE}/ingenieur-tronc-commun-1ere-annee-programme-semestre-5`,
  `${BASE}/ingenieur-tronc-commun-1ere-annee-programme-semestre-6`,
  `${BASE}/ingenieur-filiere-ingenierie-de-la-chaine-logistique-icl-programme-semestre-7`,
  `${BASE}/ingenieur-filiere-ingenierie-de-la-chaine-logistique-icl-programme-semestre-8`,
  `${BASE}/ingenieur-filiere-ingenierie-de-produits-idp-programme-semestre-7`,
  `${BASE}/ingenieur-filiere-ingenierie-de-produits-idp-programme-semestre-8`,
  `${BASE}/filieres-ingenierie-de-produits-idp-br-ingenierie-de-la-chaine-logistique-icl-br-ingenierie-de-la-performance-industrielle-durable-ipid-br-semestre-9`,
];

const lecteur: LecteurEurope = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr',
  preuveLangue: { texte: 'Rubrique « Langue(s) d’enseignement » de chaque fiche, donnée par un drapeau', url: INDEX[0]! },
  portee:
    'Cours d’informatique, de données, de mathématiques, d’optimisation, d’économie et de gestion de projet des filières ICL et IdP.',
  collecter: (lire) => collecterSemestres(lire, INDEX, { retenu: /informatique|information|donn[ée]es|data|algorithm|programm|statisti|probabilit|optimi|recherche op|math|simulation|num[ée]rique|intelligence artificielle|gestion de projet|project management|[ée]conomie|[ée]thique|r[ée]seaux|logiciel/i }),
};

export default lecteur;
