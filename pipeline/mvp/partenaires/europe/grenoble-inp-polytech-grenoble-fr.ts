/** Polytech Grenoble : la filière Informatique (INFO), par ses syllabus de semestre. */
import { collecterSemestres } from './grenobleInp.js';
import type { LecteurEurope } from './modele.js';

const BASE = 'https://polytech.grenoble-inp.fr/fr/formations';
const INDEX = [
  `${BASE}/informatique-semestre-5`,
  `${BASE}/informatique-semestre-6`,
  `${BASE}/informatique-semestre-7`,
  `${BASE}/informatique-semestre-8`,
  `${BASE}/informatique-semestre-9`,
];

const lecteur: LecteurEurope = {
  universite: 'grenoble-inp-polytech-grenoble-fr',
  preuveLangue: { texte: 'Rubrique « Langue(s) d’enseignement » de chaque fiche, donnée par un drapeau', url: INDEX[0]! },
  portee:
    'Filière Informatique, semestres 5 à 9, d’après les syllabus mis à jour en 2026 ; les fiches ne citent pas d’année. Crédits non repris : la fiche ne donne que le poids dans l’UE.',
  // Les fiches portent le poids du cours dans son UE (0,5 par exemple), pas des crédits ECTS.
  collecter: async (lire) => (await collecterSemestres(lire, INDEX, { anneeMin: 0 })).map((c) => ({ ...c, credits: null })),
};

export default lecteur;
