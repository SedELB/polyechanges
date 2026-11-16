import type { Level } from '../../../../shared/types';
import { LEVEL_LABEL } from './criterion';

/*
 * Concours des modèles et calibration du critère v1, recopiés de data/calibration/report.txt,
 * data/criterion/CHANGELOG.txt et data/calibration/excluded.json : calibration.test.ts confronte chaque nombre à ces
 * fichiers. Ce sont les chiffres du gel ; les chiffres actuels se calculent sur les données du site.
 */

/** Classe d'une paire, jugée ou calculée : un niveau, ou « pas équivalent » (paire sans niveau). */
export type Judgment = Level | 'pas_equivalent';

/** Ordre des classes : lignes (jugement) et colonnes (niveau calculé) des matrices de confusion. */
export const JUDGMENTS: readonly Judgment[] = ['elevee', 'moyenne', 'faible', 'pas_equivalent'];

/** Libellés des classes, ceux du journal du critère. */
export const JUDGMENT_LABEL: Record<Judgment, string> = { ...LEVEL_LABEL, pas_equivalent: 'pas équivalent' };

/** Seuils d'un critère : détection d'une notion, début des bandes « très » et « partiel ». */
export interface Thresholds {
  detectThreshold: number;
  bandHigh: number;
  bandLow: number;
}

/** Paires jugées à l'aveugle, sur les deux échantillons. */
export const JUDGED_PAIRS = 120;

/** Ce qu'aucun juge n'a vu : un juge distinct par échantillon. */
export const HIDDEN_FROM_JUDGES: readonly string[] = ['le code du critère', 'les scores', 'les modèles'];

export interface CalibrationSample {
  /** Paires tirées. */
  file: string;
  /** Jugements de ces paires. */
  judgmentsFile: string;
  /** Graine du tirage. */
  seed: number;
  /** Paires décrites : comparées sur la description du cours d'accueil, pas sur son titre seul. */
  pairs: number;
  /** Comment les paires ont été tirées. */
  draw: string;
  /** Pourquoi l'échantillon a été ajouté ; absent pour le premier. */
  addedBecause?: string;
  /** Paires par jugement. */
  judged: Record<Judgment, number>;
}

/** Les deux échantillons, dans l'ordre. */
export const SAMPLES: readonly [CalibrationSample, CalibrationSample] = [
  {
    file: 'data/calibration/sample.json',
    judgmentsFile: 'data/calibration/judgments.json',
    seed: 42,
    pairs: 60,
    draw: '4 paires sur 5 parmi les 3 meilleurs cours d’accueil de chaque candidat, par cours de Poly et par université, et le reste au hasard',
    judged: { elevee: 0, moyenne: 1, faible: 12, pas_equivalent: 47 },
  },
  {
    file: 'data/calibration/sample-2.json',
    judgmentsFile: 'data/calibration/judgments-2.json',
    seed: 43,
    pairs: 60,
    draw: 'cours d’accueil classés premiers par au moins 2 candidats',
    addedBecause: 'le premier comptait trop peu d’équivalences',
    judged: { elevee: 3, moyenne: 5, faible: 14, pas_equivalent: 38 },
  },
];

/** Critère trivial, qui répondrait « pas équivalent » partout : accord sur les 120 paires, puis par échantillon. */
export const TRIVIAL_BASELINE: { agreement: number; bySample: readonly [number, number] } = {
  agreement: 0.708,
  bySample: [0.783, 0.633],
};

export interface FreezeTarget {
  /** Accord minimal sur les 120 paires. */
  minAgreement: number;
  /** Avance minimale sur le critère trivial. */
  minMargin: number;
  /** Barre qui en résulte : la plus haute des deux. */
  agreement: number;
  /** Atteinte par au moins un candidat. */
  reached: boolean;
}

/** Barre fixée pour geler le critère. */
export const FREEZE_TARGET: FreezeTarget = { minAgreement: 0.8, minMargin: 0.15, agreement: 0.858, reached: false };

export interface NumberRange {
  from: number;
  to: number;
}

/** Grille où chaque candidat a cherché ses seuils, bornes incluses, par pas de `step`. */
export const THRESHOLD_GRID: Record<keyof Thresholds, NumberRange> & { step: number } = {
  detectThreshold: { from: 0.4, to: 0.7 },
  bandHigh: { from: 0.6, to: 0.85 },
  bandLow: { from: 0.3, to: 0.5 },
  step: 0.05,
};

/** Seuils de départ (critère v0) : à accord égal, la calibration garde les seuils les plus proches. */
export const V0_THRESHOLDS: Thresholds = { detectThreshold: 0.55, bandHigh: 0.7, bandLow: 0.4 };

export type CandidateSlug = 'bge-base' | 'embeddinggemma' | 'embeddinggemma-2' | 'harrier-270m' | 'minilm' | 'qwen3-06b';

/** Taille sur disque, à la précision du rapport (« 437 Mo », « 1.26 Go »). */
export interface DiskSize {
  value: number;
  unit: 'Mo' | 'Go';
}

export interface ContestCandidate {
  /** data/criterion/candidates/<slug>.json */
  slug: CandidateSlug;
  /** Nom du modèle dans le journal du critère. */
  name: string;
  /** Dépôt Hugging Face du modèle. */
  modelId: string;
  /** Révision épinglée : début du hachage de commit. */
  revision: string;
  /** L'un des deux modèles plus récents du concours. */
  recent: boolean;
  /** Paramètres, en millions. */
  paramsMillions: number;
  /** Précision du journal sur ce nombre, quand il y en a une. */
  paramsNote?: string;
  disk: DiskSize;
  /** Chargement du modèle, téléchargement compris, en secondes. */
  loadSeconds: number;
  /** Calcul de toutes les paires au premier passage du modèle, en secondes. */
  passSeconds: number;
  /** Textes absents du cache de vecteurs, calculés pendant ce passage (0 : tous déjà en cache). */
  embeddedTexts: number;
  /** Accord avec les jugements sur les 120 paires, avec ses seuils calibrés. */
  agreement: number;
  /** Accord sur l'échantillon 1, puis sur l'échantillon 2. */
  bySample: readonly [number, number];
  /** Kappa de Cohen (4 classes, non pondéré), pour information. */
  kappa: number;
  /** Seuils calibrés sur les 120 paires. */
  thresholds: Thresholds;
}

/** Les six candidats, dans l'ordre du rapport. */
export const CANDIDATES: readonly ContestCandidate[] = [
  {
    slug: 'bge-base',
    name: 'bge-base-en-v1.5',
    modelId: 'Xenova/bge-base-en-v1.5',
    revision: '4d6cd88',
    recent: false,
    paramsMillions: 109,
    disk: { value: 437, unit: 'Mo' },
    loadSeconds: 3.2,
    passSeconds: 471.4,
    embeddedTexts: 13759,
    agreement: 0.767,
    bySample: [0.8, 0.733],
    kappa: 0.335,
    thresholds: { detectThreshold: 0.65, bandHigh: 0.7, bandLow: 0.4 },
  },
  {
    slug: 'embeddinggemma',
    name: 'EmbeddingGemma 300m',
    modelId: 'onnx-community/embeddinggemma-300m-ONNX',
    revision: '5090578',
    recent: false,
    paramsMillions: 303,
    disk: { value: 1.26, unit: 'Go' },
    loadSeconds: 5.5,
    passSeconds: 704.5,
    embeddedTexts: 13759,
    agreement: 0.767,
    bySample: [0.8, 0.733],
    kappa: 0.409,
    thresholds: { detectThreshold: 0.4, bandHigh: 0.75, bandLow: 0.45 },
  },
  {
    slug: 'embeddinggemma-2',
    name: 'EmbeddingGemma 2',
    modelId: 'onnx-community/embeddinggemma-2-ONNX',
    revision: 'daa72c5',
    recent: true,
    paramsMillions: 270,
    paramsNote: 'pour la partie texte',
    disk: { value: 1.12, unit: 'Go' },
    loadSeconds: 6,
    passSeconds: 960.4,
    embeddedTexts: 13759,
    agreement: 0.267,
    bySample: [0.35, 0.183],
    kappa: 0.095,
    thresholds: { detectThreshold: 0.7, bandHigh: 0.75, bandLow: 0.45 },
  },
  {
    slug: 'harrier-270m',
    name: 'harrier-oss-v1-270m',
    modelId: 'onnx-community/harrier-oss-v1-270m-ONNX',
    revision: 'd59c919',
    recent: true,
    paramsMillions: 268,
    disk: { value: 1.13, unit: 'Go' },
    loadSeconds: 4.4,
    passSeconds: 605,
    embeddedTexts: 13759,
    agreement: 0.783,
    bySample: [0.85, 0.717],
    kappa: 0.535,
    thresholds: { detectThreshold: 0.55, bandHigh: 0.85, bandLow: 0.45 },
  },
  {
    slug: 'minilm',
    name: 'all-MiniLM-L6-v2',
    modelId: 'Xenova/all-MiniLM-L6-v2',
    revision: '751bff3',
    recent: false,
    paramsMillions: 23,
    disk: { value: 91, unit: 'Mo' },
    loadSeconds: 2,
    passSeconds: 8.9,
    embeddedTexts: 0,
    agreement: 0.817,
    bySample: [0.85, 0.783],
    kappa: 0.539,
    thresholds: { detectThreshold: 0.55, bandHigh: 0.6, bandLow: 0.3 },
  },
  {
    slug: 'qwen3-06b',
    name: 'Qwen3-Embedding 0.6B',
    modelId: 'onnx-community/Qwen3-Embedding-0.6B-ONNX',
    revision: 'c25a394',
    recent: false,
    paramsMillions: 596,
    disk: { value: 2.41, unit: 'Go' },
    loadSeconds: 10.6,
    passSeconds: 2038.8,
    embeddedTexts: 13759,
    agreement: 0.842,
    bySample: [0.85, 0.833],
    kappa: 0.608,
    thresholds: { detectThreshold: 0.5, bandHigh: 0.6, bandLow: 0.3 },
  },
];

/** Candidat du concours, par son identifiant. */
export function contestCandidate(slug: CandidateSlug): ContestCandidate {
  const found = CANDIDATES.find((c) => c.slug === slug);
  if (found === undefined) throw new Error(`Candidat inconnu : ${slug}`);
  return found;
}

export interface ContestWinner {
  slug: CandidateSlug;
  /** Paires dont le niveau calculé n'est pas celui du juge. */
  disagreements: number;
}

/** Gagnant du concours : le meilleur accord sur les 120 paires. */
export const WINNER: ContestWinner = { slug: 'qwen3-06b', disagreements: 19 };

/** Matrice de confusion : `m[jugé][calculé]` = nombre de paires. */
export type ConfusionMatrix = Record<Judgment, Record<Judgment, number>>;

export interface StudentChoice {
  slug: CandidateSlug;
  /** Raison du choix, chiffres arrondis comme dans le journal du critère. */
  reason: {
    /** Écart d'accord avec le gagnant, en paires sur les 120. */
    pairsBehindWinner: number;
    /** Taille sur disque du modèle choisi, puis du gagnant. */
    disk: { chosen: DiskSize; winner: DiskSize };
    /** Passage complet, en minutes : moins de `chosenUnder` pour le modèle choisi, `winner` pour le gagnant. */
    minutes: { chosenUnder: number; winner: number };
    /** La phrase du journal du critère. */
    text: string;
  };
  /** Sur les 120 paires, avec les seuils du critère gelé. */
  confusion: ConfusionMatrix;
  /** Paires dont le niveau calculé n'est pas celui du juge. */
  disagreements: number;
  /** Constat du journal du critère, lisible dans la colonne « élevée » de la matrice. */
  noFalseElevee: string;
}

/** Modèle retenu par les étudiants à la place du gagnant : celui du critère gelé. */
export const STUDENT_CHOICE: StudentChoice = {
  slug: 'minilm',
  reason: {
    pairsBehindWinner: 3,
    disk: { chosen: { value: 91, unit: 'Mo' }, winner: { value: 2.4, unit: 'Go' } },
    minutes: { chosenUnder: 1, winner: 34 },
    text: 'L’écart est de 3 paires sur 120, et MiniLM est bien plus léger pour les cohortes suivantes : 91 Mo et moins d’une minute de calcul, contre 2,4 Go et 34 minutes.',
  },
  confusion: {
    elevee: { elevee: 2, moyenne: 0, faible: 1, pas_equivalent: 0 },
    moyenne: { elevee: 0, moyenne: 4, faible: 1, pas_equivalent: 1 },
    faible: { elevee: 0, moyenne: 2, faible: 10, pas_equivalent: 14 },
    pas_equivalent: { elevee: 0, moyenne: 0, faible: 3, pas_equivalent: 82 },
  },
  disagreements: 22,
  noFalseElevee: 'Aucune paire jugée « faible » ou « pas équivalent » ne sort « élevée » avec MiniLM.',
};

/** Paires par niveau ; `none` : paires sans niveau, que le site ne propose pas. */
export type LevelCounts = Record<Level, number> & { none: number };

/** Base au gel du critère : les mêmes paires, classées par v1 puis par v0. */
export const LEVELS_AT_FREEZE: { pairs: number; v1: LevelCounts; v0: LevelCounts } = {
  pairs: 62280,
  v1: { elevee: 11, moyenne: 114, faible: 346, none: 61809 },
  v0: { elevee: 5, moyenne: 55, faible: 165, none: 62055 },
};

export interface ExcludedModel {
  /** Modèle ou modèles, avec éditeur, licence et date quand ils sont connus. */
  model: string;
  reason: string;
}

/** Modèles récents écartés du concours, et pourquoi, dans l'ordre de data/calibration/excluded.json. */
export const EXCLUDED_MODELS: readonly ExcludedModel[] = [
  {
    model: 'onnx-community/harrier-oss-v1-0.6b-ONNX (Microsoft, MIT, mars 2026)',
    reason:
      'au plus 2 modèles plus récents dans le concours ; même famille que harrier-oss-v1-270m, retenu, pour 2,2 fois plus de paramètres (0,6 milliard)',
  },
  {
    model:
      'onnx-community/granite-embedding-311m-multilingual-r2-ONNX et granite-embedding-97m-multilingual-r2-ONNX (IBM, Apache 2.0, avril 2026)',
    reason:
      'au plus 2 modèles plus récents dans le concours ; retenus : EmbeddingGemma 2 (le plus récent, octobre 2026) et harrier-oss-v1-270m (MTEB v2 multilingue annoncé 66,5)',
  },
  {
    model: 'onnx-community/voyage-4-nano-ONNX (MongoDB, Apache 2.0, janvier 2026)',
    reason: 'au plus 2 modèles plus récents dans le concours ; plus ancien que les deux retenus',
  },
  {
    model: 'jinaai/jina-embeddings-v5-text-nano et jina-embeddings-v5-text-small (janvier 2026)',
    reason:
      'licence CC BY-NC 4.0 (usage non commercial seulement) et aucun poids ONNX pour transformers.js dans le dépôt officiel',
  },
  {
    model: 'perplexity-ai/pplx-embed-v1-0.6b (janvier 2026)',
    reason:
      'architecture « bidirectional_pplx_qwen3 » à code propre, absente de transformers.js 4.3.2 : le modèle ne se charge pas',
  },
  {
    model: 'LiquidAI/LFM2.5-Embedding-350M (mai 2026)',
    reason: 'aucun poids ONNX publié ; licence propre (LFM Open License 1.0)',
  },
];

export interface GridCorrection {
  /** Cours de Poly comparés, chacun avec sa grille de notions. */
  gridCourses: number;
  /** Notions précisées, une seule fois, après le premier calcul de l'accord. */
  notions: number;
  /** Cours dont la grille a été corrigée. */
  courses: readonly string[];
  /** Ce qui a été corrigé, selon le journal du critère. */
  scope: string;
  /** Exemple du journal : la notion avant et après. */
  example: { before: string; after: string };
  /** Accord sur les 120 paires avant puis après la correction : meilleur modèle, puis MiniLM. */
  agreement: { winner: { before: number; after: number }; chosen: { before: number; after: number } };
  /** Limite connue : le gain mesuré est optimiste. */
  limitation: string;
}

/** Grilles de v0 corrigées pendant la calibration. */
export const GRID_CORRECTION: GridCorrection = {
  gridCourses: 45,
  notions: 15,
  courses: ['INF8111', 'LOG3420', 'LOG3430', 'LOG8715'],
  scope:
    'Seules des notions trop générales, retrouvées à tort dans des cours sans rapport, ont été précisées d’après la description officielle du cours',
  example: { before: 'requirements analysis', after: 'software requirements analysis' },
  agreement: { winner: { before: 0.825, after: 0.842 }, chosen: { before: 0.8, after: 0.817 } },
  limitation: 'Les mêmes jugements ont servi à corriger et à mesurer : le gain est donc optimiste.',
};
