import type { Notion } from '../../shared/types.js';
import { round3 } from '../../shared/workload.js';
import type { Embedder } from './embedder.js';

/** Somme des carrés de chaque vecteur, calculée une seule fois : le même vecteur sert à des milliers de comparaisons. */
const carres = new WeakMap<number[], number>();
function sommeDesCarres(v: number[]): number {
  let somme = carres.get(v);
  if (somme === undefined) {
    somme = 0;
    for (let i = 0; i < v.length; i++) somme += v[i] * v[i];
    carres.set(v, somme);
  }
  return somme;
}

/** Les vecteurs ne doivent pas changer après leur première comparaison. */
export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  const na = sommeDesCarres(a);
  const nb = sommeDesCarres(b);
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export interface NotionMatch {
  found: string[];
  missing: string[];
  maxSim: Record<string, number>;
}

/**
 * Règle des notions presque synonymes (critère v2). Deux notions d'un même cours dont le cosinus atteint `similarity` se
 * confondent facilement : une seule expression vague (« software specification ») les couvrait toutes. Elles exigent
 * alors `threshold` au lieu du seuil de base.
 */
export interface NearSynonyms {
  similarity: number;
  threshold: number;
}

/** Seuil de chaque notion : le seuil de base, ou celui des notions presque synonymes s'il est plus strict. */
export function seuilsParNotion(notionVecs: number[][], threshold: number, nearSynonyms?: NearSynonyms): number[] {
  return notionVecs.map((v, i) => {
    const voisine =
      nearSynonyms !== undefined &&
      notionVecs.some((w, j) => j !== i && round3(cosine(v, w)) >= nearSynonyms.similarity);
    return voisine ? Math.max(threshold, nearSynonyms.threshold) : threshold;
  });
}

/** Les seuils d'un cours de Poly servent pour tous les cours comparés à lui. */
const derniersSeuils = new WeakMap<number[][], { cle: string; seuils: number[] }>();
function seuilsGardes(notionVecs: number[][], threshold: number, nearSynonyms?: NearSynonyms): number[] {
  const cle = JSON.stringify([threshold, nearSynonyms]);
  const garde = derniersSeuils.get(notionVecs);
  if (garde?.cle === cle) return garde.seuils;
  const seuils = seuilsParNotion(notionVecs, threshold, nearSynonyms);
  derniersSeuils.set(notionVecs, { cle, seuils });
  return seuils;
}

/** Règle de détection, à partir de vecteurs déjà calculés : cosinus maximal, arrondi à trois décimales, seuil inclus. */
export function scoreNotions(
  notions: Notion[],
  notionVecs: number[][],
  passageVecs: number[][],
  threshold: number,
  nearSynonyms?: NearSynonyms,
): NotionMatch {
  const seuils = seuilsGardes(notionVecs, threshold, nearSynonyms);
  const found: string[] = [];
  const missing: string[] = [];
  const maxSim: Record<string, number> = {};
  notions.forEach((n, i) => {
    let best = 0;
    passageVecs.forEach((p, j) => {
      const s = cosine(notionVecs[i], p);
      if (j === 0 || s > best) best = s;
    });
    maxSim[n.id] = round3(best);
    (maxSim[n.id] >= seuils[i] ? found : missing).push(n.id);
  });
  return { found, missing, maxSim };
}

/** Cherche chaque notion de la grille dans les passages d'un cours. */
export async function detectNotions(
  notions: Notion[],
  passages: string[],
  embedder: Embedder,
  threshold: number,
  nearSynonyms?: NearSynonyms,
): Promise<NotionMatch> {
  const notionVecs = await embedder.embed(notions.map((n) => n.en), 'notion');
  const passageVecs = passages.length > 0 ? await embedder.embed(passages, 'passage') : [];
  return scoreNotions(notions, notionVecs, passageVecs, threshold, nearSynonyms);
}
