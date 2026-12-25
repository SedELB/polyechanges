import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { developper, FICHIERS, type FichierCorrespondances, type FichierCorrespondancesAbrege } from '../../../shared/mvp/index.js';
import { DOSSIER_SORTIE } from '../config.js';

/** Toutes les paires publiées d'une université : celles des cours de grille, puis celles des cours au choix. */
export function lirePubliees(universite: string): FichierCorrespondances {
  const [grille, choix] = [FICHIERS.correspondances(universite), FICHIERS.correspondancesAuChoix(universite)].map((chemin) =>
    developper(JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as FichierCorrespondancesAbrege),
  );
  return { ...grille, correspondances: [...grille.correspondances, ...choix.correspondances] };
}
