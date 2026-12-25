/**
 * L'analyse d'une paire : une probabilité, des dimensions vérifiées chacune à part, une catégorie et une confiance, avec les
 * phrases qui les fondent. Tout vient des textes publiés et des règles de Poly ; ce qui n'est pas publié est dit manquant, et
 * ne compte jamais comme favorable.
 */
import type { ChargeCours, CoursHote } from '../../shared/mvp/index.js';
import type { Charge } from './charge.js';
import { contributions, type Modele } from './modele.js';
import type { EtatNotion, Moteur } from './moteur.js';
import { mots } from './mots.js';
import { LIBELLES_SIGNAUX, SIGNAUX, type Signal } from './signaux.js';

export interface NotionAnalysee {
  id: string;
  fr: string;
  etat: EtatNotion;
  /** Le passage qui la fonde, mot pour mot ; `null` si la notion n'est pas mentionnée. */
  passage: string | null;
}

export type EtatDimension = 'favorable' | 'mitige' | 'defavorable' | 'non-publie';

export interface Dimension {
  id: 'notions' | 'sujet' | 'unicite' | 'charge' | 'niveau' | 'langue' | 'prealables' | 'pratique';
  libelle: string;
  etat: EtatDimension;
  /** De 0 à 1 ; `null` quand un nombre voudrait en dire plus que ce qu'on sait. */
  note: number | null;
  /** Comment elle est mesurée. */
  methode: string;
  /** Ce qui la fonde : une phrase du cours, un nombre publié, une règle. */
  preuves: string[];
  /** Ce qu'elle ajoute (ou retire) à la probabilité, en logit ; `null` : elle se vérifie à part et n'y change rien. */
  contribution: number | null;
}

export type Categorie = 'forte' | 'probable' | 'partielle' | 'faible' | 'information-insuffisante' | 'incompatible' | 'avis-expert';

export const LIBELLES_CATEGORIES: Record<Categorie, string> = {
  forte: 'Forte compatibilité de contenu',
  probable: 'Bon potentiel',
  partielle: 'Compatibilité partielle',
  faible: 'Faible compatibilité',
  'information-insuffisante': 'Information insuffisante',
  incompatible: 'Incompatible',
  'avis-expert': 'À faire lire par une personne',
};

export type Confiance = 'haute' | 'moyenne' | 'basse';

/** Rappel joint à chaque analyse : le moteur ne reconnaît aucun cours. */
export const AVERTISSEMENT = 'Estimation calculée. Seule Polytechnique Montréal reconnaît une équivalence.';

/**
 * Sous 150 caractères, un texte ne permet presque jamais de conclure : les juges n'y ont trouvé une équivalence que 5 fois sur
 * 284, contre 12 % ailleurs. Ce n'est pas que ces cours sont différents, c'est qu'ils ne disent rien.
 */
export const TEXTE_MINIMUM = 150;

export interface Paire {
  probabilite: number;
  /** Ce qui interdit la paire, quel que soit son contenu : cours fermé aux étudiants de bac, jamais admis au contrat… */
  obstacles: readonly string[];
  /** Longueur du texte lu (description et plan). */
  longueur: number;
  /** Avis des juges, de 0 (pas équivalent) à 3 (élevée) ; vide si personne n'a lu la paire. */
  avis: readonly number[];
}

const bonne = (avis: number): boolean => avis >= 2;

/**
 * Les règles, dans l'ordre : un obstacle d'abord, qu'aucune ressemblance ne rachète ; puis un désaccord, entre les juges ou avec
 * eux ; puis un texte trop court ; enfin la probabilité.
 */
export function categorie({ probabilite: p, obstacles, longueur, avis }: Paire, { forte, probable, possible }: Moteur['seuils']): Categorie {
  if (obstacles.length > 0) return 'incompatible';
  if (avis.length > 0) {
    const [severe, favorable] = [Math.min(...avis), Math.max(...avis)];
    if (bonne(severe) !== bonne(favorable) || (p >= forte && !bonne(favorable)) || (p < possible && bonne(severe))) return 'avis-expert';
  }
  if (longueur < TEXTE_MINIMUM && p < probable) return 'information-insuffisante';
  if (p >= forte) return 'forte';
  if (p >= probable) return 'probable';
  return p >= possible ? 'partielle' : 'faible';
}

/**
 * La confiance ne dit pas si la paire est bonne, mais à quel point on peut se fier à l'analyse : combien de juges l'ont lue,
 * s'ils sont d'accord entre eux et avec le calcul, et si le texte en dit assez.
 */
export function confiance({ probabilite: p, longueur, avis }: Omit<Paire, 'obstacles'>, { forte, probable, possible }: Moteur['seuils']): Confiance {
  if (longueur < TEXTE_MINIMUM) return 'basse';
  const cote = p >= probable;
  const accord = avis.every((a) => bonne(a) === cote);
  if (avis.length === 2 && accord) return 'haute';
  if (avis.length > 0) return accord ? 'moyenne' : 'basse';
  return p >= forte || p < possible ? 'moyenne' : 'basse';
}

/** Mots qui annoncent une information, dans l'anglais des catalogues. */
const PRATIQUE = /\b(?:lab(?:s|oratory|oratories)?|projects?|hands-on|practical (?:work|sessions?|exercises?)|programming assignments?)\b/i;
const PREALABLES = /\b(?:pre-?requisites?|prior knowledge|background in|(?:is|are) assumed|must have (?:completed|taken)|requires? (?:basic|good|solid|knowledge))\b/i;

const PHRASE = /(?<=[.;!?])\s+|\n+/;
const LONGUEUR_CITATION = 200;

/** Le texte, ou sa partie autour de la position `ou` s'il est long ; ce qui est coupé est marqué « … ». */
function extrait(texte: string, ou = 0): string {
  if (texte.length <= LONGUEUR_CITATION) return texte;
  const debut = Math.max(0, Math.min(ou - LONGUEUR_CITATION / 2, texte.length - LONGUEUR_CITATION));
  const fin = debut + LONGUEUR_CITATION;
  return `${debut > 0 ? '…' : ''}${texte.slice(debut, fin).trim()}${fin < texte.length ? '…' : ''}`;
}

/** La première phrase du texte où `quoi` apparaît, mot pour mot. */
const citer = (texte: string, quoi: RegExp): string | null => {
  const phrase = texte.split(PHRASE).map((p) => p.trim()).find((p) => quoi.test(p));
  return phrase ? extrait(phrase, phrase.search(quoi)) : null;
};

/** Le passage à montrer pour une notion : celui qui lui ressemble le plus, en comptant autant le sens que les mots. */
export function passageDe(notion: string, passages: readonly string[], cosinus: readonly number[]): string {
  const siens = new Set(mots(notion));
  const part = (t: string): number => {
    const presents = new Set(mots(t));
    return siens.size === 0 ? 0 : [...siens].filter((m) => presents.has(m)).length / siens.size;
  };
  const notes = passages.map((t, i) => cosinus[i] + part(t));
  const choisi = passages[notes.indexOf(Math.max(...notes))];
  const ou = [...choisi.matchAll(/[\p{L}\p{N}+#]+/gu)].find((m) => mots(m[0]).some((x) => siens.has(x)))?.index;
  return extrait(choisi, ou);
}

export interface CoursAnalyse {
  description: string;
  plan: string | null;
  charge: ChargeCours;
  niveau: CoursHote['niveau'];
  langues: CoursHote['langues'];
}

const ETAT_CHARGE: Record<Charge['etat'], EtatDimension> = {
  conforme: 'favorable',
  'plus-lourde': 'mitige',
  'plus-legere': 'defavorable',
  inconnue: 'non-publie',
  'non-comparable': 'non-publie',
};

/** `ects` et `h` avec une virgule, comme sur le site. */
const nombre = (x: number): string => String(Math.round(x * 100) / 100).replace('.', ',');

function phraseCharge(c: Charge): string {
  if (c.etat === 'inconnue') return `Crédits ou heures non publiés. ${c.regle}`;
  if (!c.calcul || c.calcul.actual === null) return c.regle;
  const u = c.calcul.kind === 'ECTS' ? 'ECTS' : 'h de classe';
  return `${nombre(c.calcul.actual)} ${u} pour ${nombre(c.calcul.expected)} attendus. ${c.regle}`;
}

/** Chaque dimension à part : une bonne note de contenu ne cache jamais une charge trop légère ou un niveau différent. */
export function dimensions(modele: Modele, signaux: ArrayLike<number>, notions: readonly NotionAnalysee[], cours: CoursAnalyse, charge: Charge): Dimension[] {
  const apports = contributions(modele, signaux);
  const signal = (s: Signal): number => signaux[SIGNAUX.indexOf(s)];
  const apport = (...s: Signal[]): number => s.reduce((n, x) => n + apports[SIGNAUX.indexOf(x)], 0);
  const methode = (...s: Signal[]): string => s.map((x) => LIBELLES_SIGNAUX[x]).join(' ; ');
  /** Favorable si la dimension monte la probabilité par rapport à une paire moyenne, défavorable si elle la baisse. */
  const selon = (c: number): EtatDimension => (c > 0.25 ? 'favorable' : c < -0.25 ? 'defavorable' : 'mitige');

  const compte = (e: EtatNotion): number => notions.filter((n) => n.etat === e).length;
  const contenu = apport('notionsSens', 'notionsMots', 'mots');
  const sujet = apport('sujet', 'titre');
  const unicite = apport('margePoly', 'rangPoly', 'margeUniversite');
  const devant = Math.round(Math.exp(signal('rangPoly')) - 1);
  const texte = [cours.description, cours.plan ?? ''].join('\n');
  const pratique = citer(texte, PRATIQUE);
  const prealables = citer(texte, PREALABLES);
  return [
    {
      id: 'notions',
      libelle: 'Notions du cours de Poly',
      etat: selon(contenu),
      note: (compte('ecrite') + compte('evoquee') / 2) / notions.length,
      methode: methode('notionsSens', 'notionsMots', 'mots'),
      preuves: [`${compte('ecrite')} écrites, ${compte('evoquee')} évoquées, ${compte('non-mentionnee')} non mentionnées, sur ${notions.length}`],
      contribution: contenu,
    },
    {
      id: 'sujet',
      libelle: 'Sujet d’ensemble',
      etat: selon(sujet),
      note: Math.max(0, signal('sujet')),
      methode: methode('sujet', 'titre'),
      preuves: [`Cours entiers ${nombre(signal('sujet'))}, titres ${nombre(signal('titre'))} (cosinus, 1 au plus)`],
      contribution: sujet,
    },
    {
      id: 'unicite',
      libelle: 'Meilleur rapprochement possible',
      etat: selon(unicite),
      note: null,
      methode: methode('margePoly', 'rangPoly', 'margeUniversite'),
      preuves: [devant === 0 ? 'Aucun autre cours de Poly ne lui ressemble plus' : `${devant} autre${devant > 1 ? 's' : ''} cours de Poly lui ressemble${devant > 1 ? 'nt' : ''} plus`],
      contribution: unicite,
    },
    { id: 'charge', libelle: 'Charge de travail', etat: ETAT_CHARGE[charge.etat], note: null, methode: 'Crédits publiés, comparés par la règle citée', preuves: [phraseCharge(charge)], contribution: null },
    {
      id: 'niveau',
      libelle: 'Niveau',
      etat: cours.niveau === null ? 'non-publie' : cours.niveau === 'premier-cycle' ? 'favorable' : 'mitige',
      note: null,
      methode: 'Cycle publié par l’université',
      preuves: [cours.niveau === null ? 'Cycle non publié' : cours.niveau === 'premier-cycle' ? 'Premier cycle' : 'Cycles supérieurs : à confirmer avec l’université pour un étudiant de bac'],
      contribution: null,
    },
    {
      id: 'langue',
      libelle: 'Langue d’enseignement',
      etat: cours.langues ? 'favorable' : 'non-publie',
      note: null,
      methode: 'Langues publiées pour ce cours',
      preuves: [cours.langues ? cours.langues.map((l) => (l === 'en' ? 'anglais' : 'français')).join(' ou ') : 'Non publiée pour ce cours'],
      contribution: null,
    },
    {
      id: 'prealables',
      libelle: 'Préalables',
      etat: prealables ? 'mitige' : 'non-publie',
      note: null,
      methode: 'Phrase du cours qui en parle',
      preuves: [prealables ?? 'Le texte n’en dit rien'],
      contribution: null,
    },
    {
      id: 'pratique',
      libelle: 'Laboratoires et projets',
      etat: pratique ? 'favorable' : 'non-publie',
      note: null,
      methode: 'Phrase du cours qui en parle',
      preuves: [pratique ?? 'Le texte n’en dit rien'],
      contribution: null,
    },
  ];
}
