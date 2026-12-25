/**
 * Mesures de classement et de probabilité, sans dépendance. `y` : 1 pour une bonne paire, 0 sinon ; `s` : la note donnée.
 * Une note plus haute veut toujours dire « plus probable ».
 */

/** Aire sous la courbe ROC : probabilité qu'une bonne paire soit mieux notée qu'une mauvaise (0,5 = hasard). Égalités comptées ½. */
export function auc(y: readonly number[], s: readonly number[]): number {
  const ordre = s.map((_, i) => i).sort((a, b) => s[a] - s[b]);
  const positifs = y.reduce((n, v) => n + v, 0);
  const negatifs = y.length - positifs;
  if (positifs === 0 || negatifs === 0) return Number.NaN;
  let rangs = 0;
  for (let i = 0; i < ordre.length; ) {
    let j = i;
    while (j < ordre.length && s[ordre[j]] === s[ordre[i]]) j++;
    const rang = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) if (y[ordre[k]] === 1) rangs += rang;
    i = j;
  }
  return (rangs - (positifs * (positifs + 1)) / 2) / (positifs * negatifs);
}

/** Précision moyenne (aire sous la courbe précision-rappel). À égalité, l'ordre est pessimiste : les mauvaises d'abord. */
export function precisionMoyenne(y: readonly number[], s: readonly number[]): number {
  const ordre = s.map((_, i) => i).sort((a, b) => s[b] - s[a] || y[a] - y[b]);
  let vus = 0;
  let somme = 0;
  ordre.forEach((i, rang) => {
    if (y[i] === 1) somme += ++vus / (rang + 1);
  });
  return vus === 0 ? Number.NaN : somme / vus;
}

/** Score de Brier : écart quadratique moyen entre la probabilité annoncée et ce qui est vrai (0 = parfait). */
export const brier = (y: readonly number[], p: readonly number[]): number => y.reduce((n, v, i) => n + (p[i] - v) ** 2, 0) / y.length;

export interface Tranche {
  de: number;
  a: number;
  n: number;
  /** Probabilité moyenne annoncée. */
  annoncee: number;
  /** Part de bonnes paires observée. */
  observee: number;
}

/** Courbe de fiabilité, par tranches égales de probabilité. */
export function fiabilite(y: readonly number[], p: readonly number[], tranches = 10): Tranche[] {
  const t = Array.from({ length: tranches }, () => ({ n: 0, p: 0, y: 0 }));
  p.forEach((v, i) => {
    const k = Math.min(tranches - 1, Math.floor(v * tranches));
    t[k].n++;
    t[k].p += v;
    t[k].y += y[i];
  });
  return t.map((x, k) => ({ de: k / tranches, a: (k + 1) / tranches, n: x.n, annoncee: x.n ? x.p / x.n : 0, observee: x.n ? x.y / x.n : 0 }));
}

/** Erreur de calibration (ECE) : écart moyen entre probabilité annoncée et part observée, pondéré par le nombre de paires. */
export const erreurCalibration = (y: readonly number[], p: readonly number[], tranches = 10): number =>
  fiabilite(y, p, tranches).reduce((n, t) => n + (t.n / y.length) * Math.abs(t.annoncee - t.observee), 0);

/** Une recherche : les gains (0 = mauvais) des cours, dans l'ordre où le moteur les rend. */
export type Classement = readonly number[];

/** Part des bons cours connus qui sont dans les `k` premiers. */
export const rappelA = (c: Classement, k: number, bons = c.filter((g) => g > 0).length): number =>
  bons === 0 ? Number.NaN : c.slice(0, k).filter((g) => g > 0).length / bons;

export const precisionA = (c: Classement, k: number): number => c.slice(0, k).filter((g) => g > 0).length / k;

/** Inverse du rang du premier bon cours (MRR, une fois moyenné). */
export function inverseDuRang(c: Classement): number {
  const i = c.findIndex((g) => g > 0);
  return i < 0 ? 0 : 1 / (i + 1);
}

/** NDCG@k : 1 si les meilleurs cours sont rangés dans le meilleur ordre possible. `ideal` : tous les gains connus. */
export function ndcg(c: Classement, k: number, ideal: readonly number[] = c): number {
  const dcg = (g: readonly number[]): number => g.slice(0, k).reduce((n, v, i) => n + (2 ** v - 1) / Math.log2(i + 2), 0);
  const parfait = dcg([...ideal].sort((a, b) => b - a));
  return parfait === 0 ? Number.NaN : dcg(c) / parfait;
}

/** Moyenne qui saute ce qui n'est pas mesurable. */
export function moyenne(v: readonly number[]): number {
  const lus = v.filter((x) => !Number.isNaN(x));
  return lus.length === 0 ? Number.NaN : lus.reduce((n, x) => n + x, 0) / lus.length;
}

/** Kappa de Cohen, pondéré (carré de l'écart) pour des avis ordonnés de 0 à `niveaux - 1`. */
export function kappaPondere(a: readonly number[], b: readonly number[], niveaux: number): number {
  const n = a.length;
  const pa = Array<number>(niveaux).fill(0);
  const pb = Array<number>(niveaux).fill(0);
  let observe = 0;
  a.forEach((x, i) => {
    pa[x]++;
    pb[b[i]]++;
    observe += (x - b[i]) ** 2;
  });
  let attendu = 0;
  for (let i = 0; i < niveaux; i++) for (let j = 0; j < niveaux; j++) attendu += ((pa[i] * pb[j]) / n) * (i - j) ** 2;
  return attendu === 0 ? 1 : 1 - observe / attendu;
}
