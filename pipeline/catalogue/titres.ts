import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FichierOffre } from '../offre/modele.js';
import type { CoursCatalogue } from './modele.js';

const DOSSIER_CATALOGUES = 'data/catalogue';

/** Par code de cours : le titre publié, notre traduction française, et le titre anglais que l'université publie, s'il y en a un. */
export type TitresTraduits = ReadonlyMap<string, { original: string; fr: string; en?: string }>;

const sansEspaces = (t: string): string => t.replace(/\s/g, '');

/** Les titres publiés dans une autre langue que l'anglais. Un titre anglais reste tel quel : c'est le titre officiel. */
export function titresTraduits(catalogue: readonly CoursCatalogue[], offre: FichierOffre | null = null): TitresTraduits {
  // La liste officielle donne le titre dans les deux langues : elle ne vaut que pour le même titre d'origine.
  const officiels = new Map((offre?.cours ?? []).map((c) => [`${c.id} ${sansEspaces(c.titreOriginal)}`, c.titre]));
  return new Map(
    catalogue.flatMap(({ code, titre }) => {
      if (titre.langueOriginale === 'en' || !titre.fr) return [];
      const en = titre.enPublie ? titre.en : officiels.get(`${code} ${sansEspaces(titre.original)}`);
      return [[code, { original: titre.original, fr: titre.fr, ...(en && { en }) }] as const];
    }),
  );
}

/** Vide pour une université sans catalogue. */
export function lireCatalogue(universite: string): CoursCatalogue[] {
  const chemin = join(DOSSIER_CATALOGUES, `${universite}.json`);
  return existsSync(chemin) ? (JSON.parse(readFileSync(chemin, 'utf8')) as CoursCatalogue[]) : [];
}
