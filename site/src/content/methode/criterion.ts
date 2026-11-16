import criterionJson from '../../../../data/criterion/v1/criterion.json';
import frozenJson from '../../../../data/criterion/v1/FROZEN.json';
import type { MatchOut } from '../../../../shared/siteData';
import type { ContentBand, Level, Workload } from '../../../../shared/types';

/** Paramètres du critère gelé, tels que versionnés dans data/criterion/v1/criterion.json. */
export interface FrozenCriterion {
  version: string;
  model: {
    /** Candidat du concours retenu (data/criterion/candidates/<slug>.json). */
    slug: string;
    /** Dépôt Hugging Face du modèle. */
    id: string;
    /** Hachage de commit complet du modèle. */
    revision: string;
    /** Précision des poids. */
    dtype: string;
    /** Passage des vecteurs des mots au vecteur du texte (« mean » : moyenne). */
    pooling: string;
    /** Préfixes ajoutés aux notions et aux passages (vides : aucun). */
    prefixes: { notion: string; passage: string };
    /** Paramètres, en millions. */
    sizeMillions: number;
    /** Bibliothèque de calcul, à sa version exacte. */
    library: string;
  };
  /** Similarité minimale (incluse) entre une notion et un passage du cours d'accueil pour que la notion soit trouvée. */
  detectThreshold: number;
  /** Part minimale (incluse) des notions trouvées pour la bande « très ». */
  bandHigh: number;
  /** Part minimale (incluse) des notions trouvées pour la bande « partiel ». */
  bandLow: number;
  /** Écart relatif de charge toléré (0.15 : 15 %). */
  workloadTolerance: number;
  /** Semaines de session à Poly, pour la charge en heures de contact. */
  polyWeeks: number;
  /** Niveau maximal d'une paire comparée sur le titre seul (description non publiée). */
  titleOnlyMaxLevel: Level;
}

/** Marque de gel, versionnée dans data/criterion/v1/FROZEN.json. */
export interface FreezeMark {
  version: string;
  /** AAAA-MM-JJ. */
  frozenAt: string;
  /** Hachage de criterion.json et notions.json au moment du gel. */
  paramsHash: string;
}

const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];

/** Niveau lu dans un fichier JSON ; toute autre valeur est une erreur. */
function toLevel(value: string): Level {
  const level = LEVELS.find((l) => l === value);
  if (level === undefined) throw new Error(`Niveau inconnu dans le critère gelé : ${value}`);
  return level;
}

/** Critère gelé, importé tel quel du dépôt. */
export const CRITERION: FrozenCriterion = { ...criterionJson, titleOnlyMaxLevel: toLevel(criterionJson.titleOnlyMaxLevel) };

/** Date et hachage du gel du critère. */
export const FROZEN: FreezeMark = frozenJson;

/** Libellés affichés des niveaux. */
export const LEVEL_LABEL: Record<Level, string> = { elevee: 'élevée', moyenne: 'moyenne', faible: 'faible' };

/** Libellés affichés des bandes de contenu, ceux du journal du critère. */
export const BAND_LABEL: Record<ContentBand, string> = { tres: 'très', partiel: 'partiel', aucun: 'aucun' };

/** Libellés affichés des verdicts de charge. */
export const WORKLOAD_LABEL: Record<Workload, string> = {
  conforme: 'conforme',
  trop_legere: 'trop légère',
  trop_lourde: 'trop lourde',
  inconnue: 'inconnue',
};

/** Une ligne du tableau des niveaux : une bande de contenu et son niveau selon la charge. */
export interface LevelRuleRow {
  band: ContentBand;
  /** Part minimale (incluse) des notions de la grille trouvées dans le cours d'accueil. */
  minScore: number;
  /** Part où commence la bande du dessus (exclue) ; null pour « très », qui va jusqu'à 1. */
  belowScore: number | null;
  /** Niveau quand la charge est conforme ; null : sans niveau, la paire n'est pas proposée. */
  conforme: Level | null;
  /** Niveau quand la charge n'est pas conforme : trop légère, trop lourde ou inconnue. */
  nonConforme: Level | null;
}

export interface LevelRules {
  /** De la bande « très » à la bande « aucun ». */
  rows: readonly LevelRuleRow[];
  /** Charges comptées comme non conformes. */
  nonConformeWorkloads: readonly Exclude<Workload, 'conforme'>[];
  /** Paire comparée sur le titre seul (description non publiée) : un titre ne permet pas de vérifier le contenu. */
  titleOnly: {
    /** Valeur de `MatchOut.textUsed` de ces paires. */
    textUsed: Extract<MatchOut['textUsed'], 'titre'>;
    /** Niveau qu'elles ne dépassent pas, quels que soient le contenu et la charge. */
    maxLevel: Level;
  };
}

/** Règles de pipeline/criterion/levels.ts (levelFor, puis capLevel), avec les seuils du critère gelé. */
export const LEVEL_RULES: LevelRules = {
  rows: [
    { band: 'tres', minScore: CRITERION.bandHigh, belowScore: null, conforme: 'elevee', nonConforme: 'moyenne' },
    { band: 'partiel', minScore: CRITERION.bandLow, belowScore: CRITERION.bandHigh, conforme: 'moyenne', nonConforme: 'faible' },
    { band: 'aucun', minScore: 0, belowScore: CRITERION.bandLow, conforme: null, nonConforme: null },
  ],
  nonConformeWorkloads: ['trop_legere', 'trop_lourde', 'inconnue'],
  titleOnly: { textUsed: 'titre', maxLevel: CRITERION.titleOnlyMaxLevel },
};
