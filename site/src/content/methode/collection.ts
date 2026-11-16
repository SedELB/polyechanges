import type { HostCourseOut } from '../../../../shared/siteData';

/*
 * Collecte, rafraîchissement et refus de la chaîne de données, d'après son code (pipeline/) : collection.test.ts
 * confronte chaque règle et chaque nombre à ce code. Les chiffres des données elles-mêmes se calculent sur les données
 * du site.
 */

/** Garde-fous d'une collecte (pipeline/collect/guards.ts) : une source qui en enfreint un échoue. */
export interface CollectionGuards {
  /** Nombre minimal de cours lus. */
  minCourses: number;
  /** Perte maximale (incluse) par rapport à la collecte précédente : 0.3 pour 30 %. */
  maxLoss: number;
  /** Part maximale (incluse) de descriptions vides parmi les cours lus. */
  maxEmptyDescriptions: number;
}

export const COLLECTION_GUARDS: CollectionGuards = { minCourses: 1, maxLoss: 0.3, maxEmptyDescriptions: 0.3 };

/** Lecture des sites (pipeline/fetch/politeFetch.ts). */
export const POLITE_FETCH: {
  /** Attente minimale entre deux requêtes au même site, en secondes. */
  minDelaySeconds: number;
  /** Une adresse que le fichier robots.txt du site interdit n'est pas lue. */
  respectsRobotsTxt: boolean;
  /** Le collecteur se présente sous ce nom. */
  userAgent: string;
} = { minDelaySeconds: 3, respectsRobotsTxt: true, userAgent: 'polyechanges-collecteur/1.0 (projet etudiant non officiel)' };

/** Âge, en jours, au-delà duquel une page enregistrée à la main est signalée à réenregistrer (procédure annuelle). */
export const SAVED_PAGE_MAX_AGE_DAYS = 300;

/** Langues des cours d'accueil comparés, puis publiés : l'anglais, et la langue non publiée. */
export const COMPARED_LANGUAGES: readonly HostCourseOut['language'][] = ['en', 'unknown'];

export interface RefreshStep {
  /** Script npm lancé par `npm run refresh` (pipeline/cli/refresh.ts). */
  script: string;
  /** Ce que fait l'étape. */
  text: string;
}

/** Étapes du rafraîchissement annuel (`npm run refresh`), dans l'ordre ; un échec arrête les suivantes. */
export const REFRESH_STEPS: readonly RefreshStep[] = [
  { script: 'partners:check', text: 'la liste des universités partenaires est comparée à celle de MoveOn' },
  { script: 'collect', text: 'toutes les sources sont relues, garde-fous compris' },
  { script: 'refresh-sources', text: 'chaque extrait cité est recherché dans une copie neuve de sa page' },
  { script: 'compare', text: 'les paires sont recalculées avec la dernière version gelée du critère' },
  { script: 'export', text: 'les données du site sont écrites, si rien ne s’y oppose' },
];

export interface Refusal {
  /** Ce qui est refusé, à la suite de « La chaîne refuse ». */
  text: string;
  /** Fichier du pipeline qui le refuse. */
  file: string;
  /** Début du message d'erreur, dans ce fichier. */
  message: string;
}

/** Ce qui arrête la comparaison ou l'export : le site garde alors les données publiées précédemment. */
export const REFUSALS: readonly Refusal[] = [
  {
    text: 'de recalculer une version gelée dont les fichiers ont changé : il faut créer une nouvelle version',
    file: 'pipeline/criterion/frozen.ts',
    message: 'est gelé depuis le',
  },
  {
    text: 'd’exporter des paires calculées avec d’autres réglages que les fichiers du critère',
    file: 'pipeline/export/export.ts',
    message: "Export bloqué : les paires en base ont été calculées avec d'autres réglages",
  },
  {
    text: 'd’exporter quand la dernière collecte d’une source a échoué',
    file: 'pipeline/export/export.ts',
    message: 'Export bloqué : la dernière collecte de la source',
  },
  {
    text: 'd’exporter quand l’extrait d’un fait d’université est introuvable dans sa page',
    file: 'pipeline/export/export.ts',
    message: 'est périmé (extrait introuvable)',
  },
  {
    text: 'd’exporter un site sans cours de Poly comparé ni paire calculée',
    file: 'pipeline/export/export.ts',
    message: 'Export bloqué : aucun cours de Poly comparé',
  },
];

/** Fichiers couverts par l'empreinte du gel (pipeline/criterion/loadCriterion.ts) : réglages et grilles de notions. */
export const FROZEN_FILES: readonly string[] = ['criterion.json', 'notions.json'];
