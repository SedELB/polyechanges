/** Les universités du corpus : ce qui a été lu, comment le télécharger, le lire, et y trouver le nom des professeurs. */
import { type Copies, ouvrirCopies } from './copies.js';
import { completerDuSite } from './deja-lues.js';
import type { Cours, Langue } from './modele.js';
import { EUROPE } from './registre-europe.js';
import { uniteDe } from './sources.js';
import { lireChulalongkorn, telechargerChulalongkorn } from './universites/chulalongkorn.js';
import { lireIitDelhi, telechargerIitDelhi } from './universites/iit-delhi.js';
import { lireBombay, lireGuwahati, telechargerBombay, telechargerGuwahati } from './universites/inde.js';
import { lireKaist, professeursKaist, telechargerKaist } from './universites/kaist.js';
import { lireKorea, professeursKorea, telechargerKorea } from './universites/korea.js';
import { lireCityu, lireTohoku, lireTongji, lireVinuniversity, telechargerCityu, telechargerTohoku, telechargerTongji, telechargerVinuni } from './universites/listes-echange.js';
import { lireMalaya, telechargerMalaya } from './universites/malaya.js';
import { lireNagoya, professeursNagoya, telechargerNagoya } from './universites/nagoya.js';
import { lireNtuSg, telechargerNtuSg } from './universites/ntu-sg.js';
import { lireNtuTw, telechargerNtuTw } from './universites/ntu-tw.js';
import { lireNtust, professeursNtust, telechargerNtust } from './universites/ntust.js';
import { lireNycu, professeursNycu, telechargerNycu } from './universites/nycu.js';
import { lirePostech, professeursPostech, telechargerPostech } from './universites/postech.js';
import { lireScienceTokyo, professeursScienceTokyo, telechargerScienceTokyo } from './universites/science-tokyo.js';
import { lireSjtu, telechargerSjtu } from './universites/sjtu.js';
import { lireSnu, telechargerSnu } from './universites/snu.js';
import { lireSutd, professeursSutd, telechargerSutd } from './universites/sutd.js';

export interface UniversiteCorpus {
  nom: string;
  pays: string;
  /** La langue du pays dans les textes publiés ; « en » si tout est publié en anglais. */
  langue: Exclude<Langue, 'mixte'>;
  /** Ce qui a été lu, et ce qui manque. */
  couverture: string;
  telecharger: () => Promise<void>;
  lire: (c: Copies) => Cours[] | Promise<Cours[]>;
  /** Les professeurs publiés : leurs noms sont retirés des textes de tous les cours. */
  professeurs?: (c: Copies) => string[] | Promise<string[]>;
}

/** Le site de l'université ne se lit pas : il ne reste que les cours que notre site connaît déjà. */
const duSite = (nom: string, pays: string, langue: UniversiteCorpus['langue'], couverture: string): UniversiteCorpus => ({ nom, pays, langue, couverture, telecharger: async () => {}, lire: () => [] });

export const UNIVERSITES = {
  'kaist-kr': {
    nom: 'KAIST',
    pays: 'Corée du Sud',
    langue: 'ko',
    couverture: 'Toutes les sessions de 2023 à 2027 (printemps) et les plans publiés. Les plans en fichier joint sont comptés, pas lus ; le recueil des descriptions (bulletin) ne se télécharge pas librement.',
    telecharger: telechargerKaist,
    lire: lireKaist,
    professeurs: professeursKaist,
  },
  'postech-kr': {
    nom: 'POSTECH',
    pays: 'Corée du Sud',
    langue: 'ko',
    couverture: 'Toutes les sessions de 2024 à 2027 (printemps) et les plans publiés.',
    telecharger: telechargerPostech,
    lire: lirePostech,
    professeurs: (c) => c.toutes('plan/').flatMap((x) => professeursPostech(x.corps.toString('utf8'))),
  },
  'korea-kr': {
    nom: 'Korea University',
    pays: 'Corée du Sud',
    langue: 'ko',
    couverture: 'Printemps et automne 2026 et les plans publiés.',
    telecharger: telechargerKorea,
    lire: lireKorea,
    professeurs: professeursKorea,
  },
  'snu-kr': {
    nom: 'Seoul National University',
    pays: 'Corée du Sud',
    langue: 'ko',
    couverture: 'Les recueils officiels 2024 (bac et cycles supérieurs), avec la description de chaque cours. Les sessions et les plans détaillés sont derrière une file d’attente : ils ne sont pas lus.',
    telecharger: telechargerSnu,
    lire: lireSnu,
  },
  'nagoya-jp': {
    nom: 'Nagoya University', pays: 'Japon', langue: 'ja',
    couverture: 'Tous les cours de 2026 et leur plan (« syllabus ») publié, en japonais et en anglais.',
    telecharger: telechargerNagoya, lire: lireNagoya, professeurs: professeursNagoya,
  },
  'sciencetokyo-jp': {
    nom: 'Institute of Science Tokyo', pays: 'Japon', langue: 'ja',
    couverture: 'Tous les cours de 2026 du recueil public et leur plan, en anglais puis en japonais.',
    telecharger: telechargerScienceTokyo, lire: lireScienceTokyo, professeurs: professeursScienceTokyo,
  },
  'tohoku-jp': {
    nom: 'Tohoku University', pays: 'Japon', langue: 'ja',
    couverture: 'Les cours du programme d’échange en anglais (JYPE), de l’automne 2024 à l’automne 2026, et les cours de japonais. Le serveur des plans de cours interdit la lecture automatique (robots.txt).',
    telecharger: telechargerTohoku, lire: lireTohoku,
  },
  'doshisha-jp': duSite('Doshisha University', 'Japon', 'ja', 'Seulement les cours déjà connus du site : le site de l’université interdit la lecture automatique (robots.txt).'),
  'ntu-tw': {
    nom: 'National Taiwan University', pays: 'Taïwan', langue: 'zh',
    couverture: 'Quatre sessions (automne 2025 à printemps 2027) : titres, crédits, type, département. Les plans portent la mention « ne pas copier sans permission » : ils ne sont pas repris.',
    telecharger: telechargerNtuTw, lire: lireNtuTw,
  },
  'ntust-tw': {
    nom: 'National Taiwan University of Science and Technology', pays: 'Taïwan', langue: 'zh',
    couverture: 'Quatre sessions (automne 2025 à printemps 2027) et la fiche publiée de chaque cours.',
    telecharger: telechargerNtust, lire: lireNtust, professeurs: professeursNtust,
  },
  'nycu-tw': {
    nom: 'National Yang Ming Chiao Tung University', pays: 'Taïwan', langue: 'zh',
    couverture: 'Quatre sessions (automne 2025 à printemps 2027) et les plans publiés.',
    telecharger: telechargerNycu, lire: lireNycu, professeurs: professeursNycu,
  },
  'ncku-tw': duSite('National Cheng Kung University', 'Taïwan', 'zh', 'Seulement les cours déjà connus du site : les textes de l’université sont réservés à ses étudiants et à son personnel.'),
  'nanyang-technological-university-sg': {
    nom: 'Nanyang Technological University', pays: 'Singapour', langue: 'en',
    couverture: 'Les cours de bac de 2026-2027, programme par programme, avec leur description et leurs préalables.',
    telecharger: telechargerNtuSg, lire: lireNtuSg,
  },
  'singapore-university-of-technology-and-design-sg': {
    nom: 'Singapore University of Technology and Design', pays: 'Singapour', langue: 'en',
    couverture: 'Toutes les pages de cours du site officiel.',
    telecharger: telechargerSutd, lire: lireSutd, professeurs: professeursSutd,
  },
  'indian-institute-of-technology-delhi-iit-delhi-in': {
    nom: 'IIT Delhi', pays: 'Inde', langue: 'en',
    couverture: 'Tout le programme officiel (curriculum.iitd.ac.in), avec la description et les acquis de chaque cours.',
    telecharger: telechargerIitDelhi, lire: lireIitDelhi,
  },
  'indian-institute-of-technology-bombay-iit-bombay-in': {
    nom: 'IIT Bombay', pays: 'Inde', langue: 'en',
    couverture: 'Génie électrique (pages de cours), mathématiques (livret officiel) et informatique (cours du site). Le catalogue complet demande un compte.',
    telecharger: telechargerBombay, lire: lireBombay,
  },
  'indian-institute-of-technology-guwahati-iit-guwahati-in': {
    nom: 'IIT Guwahati', pays: 'Inde', langue: 'en',
    couverture: 'Les programmes officiels en PDF (chimique, mathématiques, physique, santé, gestion) et les pages de cours des départements. Il n’y a pas de catalogue commun.',
    telecharger: telechargerGuwahati, lire: lireGuwahati,
  },
  'universiti-malaya-um-my': {
    nom: 'Universiti Malaya', pays: 'Malaisie', langue: 'en',
    couverture: 'Les guides officiels 2024-2025 et 2025-2026 : génie, sciences, bâti, gestion, et informatique (cours du site).',
    telecharger: telechargerMalaya, lire: lireMalaya,
  },
  'universiti-teknologi-malaysia-utm-my': duSite('Universiti Teknologi Malaysia', 'Malaisie', 'en', 'Seulement les cours d’informatique déjà connus du site : les serveurs de l’université n’ont pas répondu le 25 décembre 2026.'),
  'chulalongkorn-university-th': {
    nom: 'Chulalongkorn University', pays: 'Thaïlande', langue: 'en',
    couverture: 'Les recueils de la Faculté de génie en anglais, 2020 et 2015 (tous les départements, bac et cycles supérieurs).',
    telecharger: telechargerChulalongkorn, lire: lireChulalongkorn,
  },
  'vinuniversity-vn': {
    nom: 'VinUniversity', pays: 'Viêt Nam', langue: 'en',
    couverture: 'Les listes officielles de l’automne 2025 et du printemps 2026, tous les collèges.',
    telecharger: telechargerVinuni, lire: lireVinuniversity,
  },
  'tongji-cn': {
    nom: 'Tongji University', pays: 'Chine', langue: 'zh',
    couverture: 'Les cours ouverts aux étudiants d’échange dans les 23 écoles : titres, crédits, langue, session. Le collège d’électronique ajoute sa liste définitive de chaque session, avec le type des cours. Aucune description n’est publiée. Deux écoles manquent : l’école sino-allemande renvoie à un autre site, et le collège de propriété intellectuelle ne donne ni code, ni crédits, ni heures.',
    telecharger: telechargerTongji, lire: lireTongji,
  },
  'sjtu-cn': {
    nom: 'Shanghai Jiao Tong University', pays: 'Chine', langue: 'zh',
    couverture: 'Le Global College (toutes les fiches et les sessions publiées), l’aéronautique, les cours de bac en anglais des matériaux et les cycles supérieurs de mécanique. Les autres écoles ne publient pas leurs cours, ou une liste vide (ParisTech).',
    telecharger: telechargerSjtu, lire: lireSjtu,
  },
  'cityu-hk': {
    nom: 'City University of Hong Kong', pays: 'Hong Kong', langue: 'en',
    couverture: 'Les cours de bac ouverts aux étudiants d’échange en 2026-2027, dans 15 départements : codes, titres et session. Les crédits et les descriptions sont sur le site principal, qui bloque la lecture automatique.',
    telecharger: telechargerCityu, lire: lireCityu,
  },
  ...EUROPE,
} satisfies Record<string, UniversiteCorpus>;
export type IdUniversite = keyof typeof UNIVERSITES;

export const universite = (id: string): UniversiteCorpus => {
  const u = (UNIVERSITES as Record<string, UniversiteCorpus>)[id];
  if (!u) throw new Error(`Université inconnue : « ${id} ». Choix : ${Object.keys(UNIVERSITES).join(', ')}`);
  return u;
};

export async function lireUniversite(id: string): Promise<Cours[]> {
  const copies = ouvrirCopies(id);
  try {
    const cours = completerDuSite(id, await universite(id).lire(copies));
    return cours.map((c) => (c.departement ?? c.departementOriginal ?? c.faculte ? c : { ...c, departement: uniteDe(c.source) }));
  } finally {
    copies.fermer();
  }
}
