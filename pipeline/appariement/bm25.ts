/**
 * Recherche par mots BM25 : un mot rare dans l'ensemble des cours compte plus qu'un mot courant, et un cours ne gagne rien à
 * être long. La note est ramenée entre 0 et 1 : 1 serait un cours qui reprend beaucoup chaque mot de la recherche.
 */
const K1 = 1.2;
const B = 0.75;

export interface IndexMots {
  /** Pour chaque mot : les documents qui le contiennent, et combien de fois. */
  presences: Map<string, { document: number; fois: number }[]>;
  longueurs: number[];
  moyenne: number;
}

export function indexer(documents: readonly (readonly string[])[]): IndexMots {
  const presences: IndexMots['presences'] = new Map();
  documents.forEach((mots, document) => {
    const fois = new Map<string, number>();
    for (const m of mots) fois.set(m, (fois.get(m) ?? 0) + 1);
    for (const [m, n] of fois) {
      const liste = presences.get(m);
      if (liste) liste.push({ document, fois: n });
      else presences.set(m, [{ document, fois: n }]);
    }
  });
  const longueurs = documents.map((d) => d.length);
  return { presences, longueurs, moyenne: longueurs.reduce((n, l) => n + l, 0) / (longueurs.length || 1) };
}

/** Rareté d'un mot. Un mot absent de tous les cours a la rareté la plus haute : il reste dans le dénominateur. */
export function rarete(index: IndexMots, mot: string): number {
  const n = index.presences.get(mot)?.length ?? 0;
  return Math.log(1 + (index.longueurs.length - n + 0.5) / (n + 0.5));
}

/** La note de chaque document pour une recherche. `recherche` : mots et leur poids (1 par défaut). */
export function noterMots(index: IndexMots, recherche: ReadonlyMap<string, number> | Iterable<string>): Float32Array {
  const notes = new Float32Array(index.longueurs.length);
  const poids = recherche instanceof Map ? (recherche as ReadonlyMap<string, number>) : new Map([...(recherche as Iterable<string>)].map((m) => [m, 1]));
  let maximum = 0;
  for (const [mot, p] of poids) {
    const r = rarete(index, mot) * p;
    maximum += r * (K1 + 1);
    for (const { document, fois } of index.presences.get(mot) ?? []) {
      const norme = K1 * (1 - B + (B * index.longueurs[document]) / index.moyenne);
      notes[document] += (r * fois * (K1 + 1)) / (fois + norme);
    }
  }
  if (maximum > 0) for (let i = 0; i < notes.length; i++) notes[i] /= maximum;
  return notes;
}
