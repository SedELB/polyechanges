/** Esisar (Grenoble INP, Valence) : les syllabus de semestre mènent aux fiches de cours. */
import { lireCours, lireIndex, sansNoms } from './grenobleInp.js';
import { html, lireOuRien, type LecteurEurope } from './modele.js';

const BASE = 'https://esisar.grenoble-inp.fr';
const IRC = `${BASE}/fr/formation/filiere-informatique-reseau-et-cybersecurite-semestre`;
const EIS = `${BASE}/fr/formation/filiere-electronique-informatique-et-systemes-semestre`;
const INDEX = [
  ...['7-1', '8-1', '9-1'].flatMap((s) => [`${IRC}-${s}`, `${EIS}-${s}`]),
  `${BASE}/fr/formation/fili-egrave-re-informatique-et-r-eacute-seau-semestre-5-2`,
  `${BASE}/fr/formation/fili-egrave-re-informatique-et-r-eacute-seau-semestre-6-1`,
  `${BASE}/fr/formation/fili-egrave-re-electronique-informatique-et-syst-egrave-mes-semestre-5-2`,
  `${BASE}/fr/formation/fili-egrave-re-electronique-informatique-et-syst-egrave-mes-semestre-6-1`,
  // Master international IMESS, en anglais.
  `${BASE}/en/academics/semester-5`,
  `${BASE}/en/academics/semester-6`,
];
const HORS = /sport|anglais|english|allemand|espagnol|fran[cç]ais|french|langue|stage|internship|entrepren|projet de fin|PFE|projet industriel|industrial project|communication (écrite|orale)|culture/i;

const lecteur: LecteurEurope = {
  universite: 'grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr',
  preuveLangue: {
    texte: 'Drapeau de langue de chaque fiche ; « most of the courses are taught in French except our International Master in Embedded Systems Security taught entirely in English »',
    url: `${BASE}/en/academics/language-of-instruction`,
  },
  portee:
    'Fiches des anciennes filières IR&C et EIS et du master IMESS, emploi du temps cité 2022-2023 ou plus récent : ' +
    'l’Esisar n’a pas publié les fiches de ses quatre spécialités ouvertes depuis 2024.',
  async collecter(lire) {
    const liens = new Map<string, string>();
    for (const adresse of INDEX) {
      const page = await lireOuRien(lire, adresse);
      if (!page) continue;
      for (const c of lireIndex(html(page), adresse)) if (!HORS.test(c.titre) && !liens.has(c.code)) liens.set(c.code, c.url);
    }
    const cours = [];
    for (const url of [...liens.values()].slice(0, 140)) {
      const c = await lireCours(lire, url, 2022);
      if (c) cours.push(c);
    }
    return sansNoms(cours);
  },
};

export default lecteur;
