/**
 * Régression logistique : une probabilité à partir de quelques signaux, avec un poids lisible par signal. Choisie parce
 * que chaque note s'explique (poids × écart à la moyenne) et qu'elle s'entraîne en moins d'une seconde, sans dépendance.
 */
export interface Modele {
  signaux: string[];
  /** Pour centrer et réduire chaque signal. */
  moyennes: number[];
  ecarts: number[];
  poids: number[];
  biais: number;
}

const sigmoide = (x: number): number => 1 / (1 + Math.exp(-x));

export function logit(m: Modele, x: ArrayLike<number>): number {
  let z = m.biais;
  for (let j = 0; j < m.poids.length; j++) z += (m.poids[j] * (x[j] - m.moyennes[j])) / m.ecarts[j];
  return z;
}

export const probabilite = (m: Modele, x: ArrayLike<number>): number => sigmoide(logit(m, x));

/** Ce que chaque signal ajoute ou retire à la note, par rapport à une paire moyenne. La somme et le biais redonnent `logit`. */
export const contributions = (m: Modele, x: ArrayLike<number>): number[] => m.poids.map((p, j) => (p * (x[j] - m.moyennes[j])) / m.ecarts[j]);

/** Résout `a·x = b` (élimination de Gauss avec pivot) ; `a` et `b` sont modifiés. */
function resoudre(a: number[][], b: number[]): number[] {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[pivot][i])) pivot = r;
    [a[i], a[pivot]] = [a[pivot], a[i]];
    [b[i], b[pivot]] = [b[pivot], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = a[r][i] / a[i][i];
      if (f === 0) continue;
      for (let c = i; c < n; c++) a[r][c] -= f * a[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= a[i][c] * x[c];
    x[i] = s / a[i][i];
  }
  return x;
}

/**
 * Entraînement par la méthode de Newton, avec une pénalité L2 sur les poids (jamais sur le biais). Déterministe : les mêmes
 * exemples donnent toujours le même modèle.
 */
export function entrainer(signaux: string[], x: readonly ArrayLike<number>[], y: readonly number[], l2 = 1, tours = 25): Modele {
  const k = signaux.length;
  const n = x.length;
  const moyennes = Array<number>(k).fill(0);
  const ecarts = Array<number>(k).fill(0);
  for (const r of x) for (let j = 0; j < k; j++) moyennes[j] += r[j] / n;
  for (const r of x) for (let j = 0; j < k; j++) ecarts[j] += (r[j] - moyennes[j]) ** 2 / n;
  for (let j = 0; j < k; j++) ecarts[j] = Math.sqrt(ecarts[j]) || 1;
  const z = x.map((r) => [...Array.from({ length: k }, (_, j) => (r[j] - moyennes[j]) / ecarts[j]), 1]);
  let w = Array<number>(k + 1).fill(0);
  for (let t = 0; t < tours; t++) {
    const g = Array<number>(k + 1).fill(0);
    const h = Array.from({ length: k + 1 }, () => Array<number>(k + 1).fill(0));
    z.forEach((r, i) => {
      let s = 0;
      for (let j = 0; j <= k; j++) s += w[j] * r[j];
      const p = sigmoide(s);
      const v = Math.max(p * (1 - p), 1e-9);
      for (let j = 0; j <= k; j++) {
        g[j] += (y[i] - p) * r[j];
        for (let c = 0; c <= j; c++) h[j][c] += v * r[j] * r[c];
      }
    });
    for (let j = 0; j <= k; j++) {
      for (let c = 0; c < j; c++) h[c][j] = h[j][c];
      if (j < k) {
        g[j] -= l2 * w[j];
        h[j][j] += l2;
      }
    }
    const pas = resoudre(h, g);
    w = w.map((v, j) => v + pas[j]);
    if (Math.max(...pas.map(Math.abs)) < 1e-8) break;
  }
  return { signaux: [...signaux], moyennes, ecarts, poids: w.slice(0, k), biais: w[k] };
}

/** Plis de validation croisée : tous les exemples d'un même groupe (une université, un cours) vont dans le même pli. */
export function plisParGroupe(groupes: readonly string[], plis: number): number[] {
  const taille = new Map<string, number>();
  for (const g of groupes) taille.set(g, (taille.get(g) ?? 0) + 1);
  const charge = Array<number>(plis).fill(0);
  const pli = new Map<string, number>();
  // Les plus gros groupes d'abord, chacun dans le pli le moins rempli : des plis de taille proche, toujours les mêmes.
  for (const [g, n] of [...taille].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
    const k = charge.indexOf(Math.min(...charge));
    pli.set(g, k);
    charge[k] += n;
  }
  return groupes.map((g) => pli.get(g)!);
}

/** Un modèle par pli, entraîné sans lui. */
export function modelesParPli(signaux: string[], x: readonly ArrayLike<number>[], y: readonly number[], pli: readonly number[], plis: number, l2 = 1): Modele[] {
  return Array.from({ length: plis }, (_, k) => {
    const appris = pli.flatMap((v, i) => (v === k ? [] : [i]));
    return entrainer(signaux, appris.map((i) => x[i]), appris.map((i) => y[i]), l2);
  });
}

/** Probabilité de chaque exemple, donnée par un modèle qui n'a rien vu de son groupe. */
export function validationCroisee(signaux: string[], x: readonly ArrayLike<number>[], y: readonly number[], groupes: readonly string[], plis = 5, l2 = 1): number[] {
  const pli = plisParGroupe(groupes, plis);
  const modeles = modelesParPli(signaux, x, y, pli, plis, l2);
  return x.map((r, i) => probabilite(modeles[pli[i]], r));
}
