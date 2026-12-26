/**
 * Chaque notion de Poly contre chaque passage des cours des universités, une seule fois pour tout le monde : le % du critère
 * gelé (`versCorrespondances`) et les signaux du moteur (`signaux.ts`) lisent le même tableau.
 */
import { round3 } from '../../shared/workload.js';
import { cosine } from '../criterion/content.js';
import type { Embedder } from '../criterion/embedder.js';
import { splitPassages } from '../criterion/passages.js';
import { meilleursPassages, versMatrice, type Meilleurs } from './vecteurs.js';

export interface TextesCours {
  titre: string;
  description: string;
  plan: string | null;
}

export interface Ressemblances {
  /** Rang de la première notion de chaque cours de Poly ; un élément de plus à la fin. */
  debut: number[];
  vecteursNotions: number[][];
  meilleurs: Meilleurs;
  /** Les passages de chaque cours, dans l'ordre de `meilleurs.passage`. */
  passages: string[][];
  /** Le cosinus maximal arrondi à trois décimales atteint-il le seuil ? Même réponse que `scoreNotions`, au bit près. */
  atteint: (notion: number, cours: number, seuil: number) => boolean;
}

/** Écart possible entre le calcul en `float32` et `cosine` : plus près que ça d'un arrondi, on refait le calcul exact. */
const DOUTE = 2e-6;

export async function comparerNotions(
  poly: readonly { notions: readonly { en: string }[] }[],
  cours: readonly TextesCours[],
  embedder: Pick<Embedder, 'embed'>,
): Promise<Ressemblances> {
  const debut = [0];
  for (const p of poly) debut.push(debut[debut.length - 1] + p.notions.length);
  const vecteursNotions = await embedder.embed(poly.flatMap((p) => p.notions.map((n) => n.en)), 'notion');

  const passages = cours.map((c) => splitPassages({ title: c.titre, description: c.description, outline: c.plan }));
  const rangDe = new Map<string, number>();
  const rangs = passages.map((l) =>
    l.map((t) => {
      const r = rangDe.get(t) ?? rangDe.size;
      rangDe.set(t, r);
      return r;
    }),
  );
  const vecteurs = await embedder.embed([...rangDe.keys()], 'passage');
  const meilleurs = await meilleursPassages(versMatrice(vecteursNotions), versMatrice(vecteurs), rangs);

  const atteint = (n: number, h: number, seuil: number): boolean => {
    const v = meilleurs.valeur[n * cours.length + h];
    const reste = v * 1000 - Math.floor(v * 1000);
    if (Math.abs(reste - 0.5) > DOUTE * 1000) return round3(v) >= seuil;
    return round3(rangs[h].length === 0 ? 0 : Math.max(...rangs[h].map((r) => cosine(vecteursNotions[n], vecteurs[r])))) >= seuil;
  };
  return { debut, vecteursNotions, meilleurs, passages, atteint };
}
