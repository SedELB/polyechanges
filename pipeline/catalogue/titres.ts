import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CoursCatalogue } from './modele.js';

const DOSSIER_CATALOGUES = 'data/catalogue';

/** Par code de cours : le titre publié et notre traduction française. */
export type TitresTraduits = ReadonlyMap<string, { original: string; fr: string }>;

/** Les titres publiés dans une autre langue que l'anglais. Un titre anglais reste tel quel : c'est le titre officiel. */
export function titresTraduits(catalogue: readonly CoursCatalogue[]): TitresTraduits {
  return new Map(
    catalogue.flatMap(({ code, titre }) =>
      titre.langueOriginale !== 'en' && titre.fr ? [[code, { original: titre.original, fr: titre.fr }] as const] : [],
    ),
  );
}

/** Vide pour une université sans catalogue traduit. */
export function lireTitresTraduits(universite: string): TitresTraduits {
  const chemin = join(DOSSIER_CATALOGUES, `${universite}.json`);
  return existsSync(chemin) ? titresTraduits(JSON.parse(readFileSync(chemin, 'utf8')) as CoursCatalogue[]) : new Map();
}
