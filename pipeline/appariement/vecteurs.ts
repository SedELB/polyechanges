/**
 * Calcul de ressemblance rapide : des vecteurs de norme 1 rangés dans un seul tableau `Float32Array`, donc un cosinus est un
 * simple produit. Même résultat que `cosine`, à la précision des `float32` près (écart mesuré : moins d'un millionième).
 */
export interface Matrice {
  /** Nombre de vecteurs. */
  n: number;
  taille: number;
  v: Float32Array;
}

export function versMatrice(vecteurs: readonly (readonly number[])[]): Matrice {
  const taille = vecteurs[0]?.length ?? 0;
  const v = new Float32Array(vecteurs.length * taille);
  vecteurs.forEach((x, i) => {
    let carre = 0;
    for (let k = 0; k < taille; k++) carre += x[k] * x[k];
    const norme = carre === 0 ? 1 : Math.sqrt(carre);
    for (let k = 0; k < taille; k++) v[i * taille + k] = x[k] / norme;
  });
  return { n: vecteurs.length, taille, v };
}

/** Cosinus entre le vecteur `i` de `a` et le vecteur `j` de `b`. */
export function produit(a: Matrice, i: number, b: Matrice, j: number): number {
  const { taille, v } = a;
  const w = b.v;
  let p = i * taille;
  let q = j * taille;
  const fin = p + taille - 3;
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  for (; p < fin; p += 4, q += 4) {
    s0 += v[p] * w[q];
    s1 += v[p + 1] * w[q + 1];
    s2 += v[p + 2] * w[q + 2];
    s3 += v[p + 3] * w[q + 3];
  }
  for (const bout = (i + 1) * taille; p < bout; p++, q++) s0 += v[p] * w[q];
  return s0 + s1 + s2 + s3;
}

export interface Meilleurs {
  /** Meilleur cosinus de la notion `n` dans le cours `h`, à l'indice `n * cours + h` ; 0 sans passage. */
  valeur: Float32Array;
  /** Rang, dans les passages du cours, de celui qui le donne ; -1 sans passage. */
  passage: Int16Array;
  cours: number;
}

/** Passages multipliés d'un coup : assez pour occuper le processeur, assez peu pour rester sous 100 Mo. */
const LOT = 24_000;
/** Sous cette taille, une simple boucle suffit et n'a pas à charger ONNX Runtime. */
const PETIT = 1_000_000;

/** Tous les cosinus entre `a` et les vecteurs de `b` du rang `de` (compris) au rang `fin` (exclu), ligne par ligne. */
async function produits(a: Matrice, b: Matrice, de: number, fin: number): Promise<Float32Array> {
  const n = fin - de;
  if (a.n * b.n < PETIT) return Float32Array.from({ length: a.n * n }, (_, i) => produit(a, Math.floor(i / n), b, de + (i % n)));
  // Le produit de matrices d'ONNX Runtime, déjà là pour le modèle : cent fois plus rapide qu'une boucle JavaScript.
  const { matmul, Tensor } = await import('@huggingface/transformers');
  const transposee = new Float32Array(n * b.taille);
  for (let i = 0; i < n; i++) for (let k = 0; k < b.taille; k++) transposee[k * n + i] = b.v[(de + i) * b.taille + k];
  const r = await matmul(new Tensor('float32', a.v, [a.n, a.taille]), new Tensor('float32', transposee, [b.taille, n]));
  return r.data as Float32Array;
}

/**
 * Pour chaque notion et chaque cours, le passage qui lui ressemble le plus. `passages[h]` : les rangs, dans `textes`, des
 * passages du cours `h` ; un passage répété d'un cours à l'autre n'est comparé qu'une fois.
 */
export async function meilleursPassages(notions: Matrice, textes: Matrice, passages: readonly (readonly number[])[]): Promise<Meilleurs> {
  const cours = passages.length;
  const valeur = new Float32Array(notions.n * cours);
  const passage = new Int16Array(notions.n * cours).fill(-1);
  for (let de = 0; de < textes.n; de += LOT) {
    const fin = Math.min(textes.n, de + LOT);
    const lot = await produits(notions, textes, de, fin);
    passages.forEach((siens, h) => {
      siens.forEach((t, rang) => {
        if (t < de || t >= fin) return;
        for (let n = 0; n < notions.n; n++) {
          const s = lot[n * (fin - de) + t - de];
          const i = n * cours + h;
          // À égalité, le premier passage du cours l'emporte, quel que soit l'ordre des lots.
          if (passage[i] >= 0 && (s < valeur[i] || (s === valeur[i] && passage[i] < rang))) continue;
          valeur[i] = s;
          passage[i] = rang;
        }
      });
    });
  }
  return { valeur, passage, cours };
}
