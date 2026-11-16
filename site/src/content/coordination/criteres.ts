import type { Level } from '../../../../shared/types';

/** Seuils d’une version du critère de comparaison, tels que les fixe son fichier data/criterion/<version>/criterion.json. */
export interface CriterionThresholds {
  /** Contenu « très couvert » à partir de cette part des notions de la grille (0 à 1). */
  bandHigh: number;
  /** Contenu « partiellement couvert » à partir de cette part ; en dessous, aucune correspondance n’est retenue. */
  bandLow: number;
  /** Niveau maximal d’une paire comparée sur le seul titre (description non publiée) ; absent : aucun plafond. */
  titleOnlyMaxLevel?: Level;
}

/**
 * Seuils de chaque version du critère, recopiés de data/criterion/<version>/criterion.json : le test les compare au
 * fichier, et échoue si une version du dépôt manque ici. Une version absente de cette liste est décrite sans chiffres.
 */
export const CRITERION_THRESHOLDS: Readonly<Record<string, CriterionThresholds>> = {
  v0: { bandHigh: 0.7, bandLow: 0.4 },
  v1: { bandHigh: 0.6, bandLow: 0.3, titleOnlyMaxLevel: 'faible' },
};

/** Seuils de la version des données, ou null si cette version n’est pas connue de la liste. */
export function thresholdsFor(criterionVersion: string): CriterionThresholds | null {
  return Object.hasOwn(CRITERION_THRESHOLDS, criterionVersion) ? CRITERION_THRESHOLDS[criterionVersion]! : null;
}
