/** Les notions étiquetées à la main (`data/appariement/notions-verite.json`), pour mesurer ce que le moteur repère. */
import { readFileSync } from 'node:fs';
import { z } from 'zod';

export const VERITE = 'data/appariement/notions-verite.json';

const schema = z.strictObject({
  methode: z.string(),
  lueLe: z.iso.date(),
  paires: z.array(
    z.strictObject({
      sigle: z.string(),
      universite: z.string(),
      cours: z.string(),
      /** 2 : écrite ; 1 : évoquée ; 0 : absente du texte. */
      notes: z.record(z.string(), z.union([z.literal(0), z.literal(1), z.literal(2)])),
    }),
  ),
});

export interface NotionEtiquetee {
  /** La paire d'où elle vient : les notions d'une même paire restent dans le même pli. */
  paire: string;
  /** Rang de la notion dans le tableau, et du cours d'accueil. */
  notion: number;
  h: number;
  p: number;
  note: 0 | 1 | 2;
}

/** Une notion ou un cours disparu depuis l'étiquetage arrête tout : la mesure ne porterait plus sur les mêmes textes. */
export function lireVerite(
  poly: readonly { sigle: string; notions: readonly { id: string }[] }[],
  debut: readonly number[],
  hotes: readonly { universite: string; id: string }[],
  chemin = VERITE,
): NotionEtiquetee[] {
  return schema.parse(JSON.parse(readFileSync(chemin, 'utf8'))).paires.flatMap((x) => {
    const p = poly.findIndex((c) => c.sigle === x.sigle);
    const h = hotes.findIndex((c) => c.universite === x.universite && c.id === x.cours);
    if (p < 0 || h < 0) throw new Error(`${chemin} : ${x.sigle} ou ${x.universite} ${x.cours} n'est plus comparé`);
    return poly[p].notions.map(({ id }, i): NotionEtiquetee => {
      const note = x.notes[id];
      if (note === undefined) throw new Error(`${chemin} : ${x.sigle}, notion ${id} sans étiquette`);
      return { paire: `${x.sigle}|${x.universite}|${x.cours}`, notion: debut[p] + i, h, p, note };
    });
  });
}
