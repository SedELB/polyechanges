import frozenJson from '../../../../data/criterion/v1/FROZEN.json';

/*
 * Faits de la méthode cités par l'accueil, tirés des documents du dépôt : la marque de gel du critère
 * (data/criterion/v1/FROZEN.json, importée telle quelle) et la taille de la calibration (data/calibration/report.txt,
 * recopiée ici). methode.test.ts confronte chacun à ces fichiers et aux données publiées.
 */

/** Critère de comparaison gelé : version et date du gel (AAAA-MM-JJ). */
export const FROZEN_CRITERION: { version: string; frozenAt: string } = {
  version: frozenJson.version,
  frozenAt: frozenJson.frozenAt,
};

/** Paires jugées à l'aveugle, sur les deux échantillons, pour calibrer le critère (« Ensemble : 120 paires »). */
export const CALIBRATION_PAIRS = 120;
