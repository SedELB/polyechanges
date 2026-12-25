/**
 * Le banc d'essai : apprendre le moteur, puis le mesurer sur des universités (ou des cours de Poly) qu'il n'a jamais vues, à
 * côté de la méthode d'avant et de ses variantes. Aucun nombre n'est écrit à la main : tout sort des paires lues.
 */
import { auc, brier, erreurCalibration, inverseDuRang, moyenne, ndcg, precisionA, precisionMoyenne, rappelA } from './mesures.js';
import type { Exemple } from './exemples.js';

export interface Qualite {
  auc: number;
  ap: number;
  /** Séparer « élevée » de « moyenne », parmi les bonnes paires. */
  aucElevee: number;
  /** Par recherche (un cours de Poly dans une université), parmi les paires lues ; seulement s'il y a une bonne paire. */
  p1: number;
  mrr: number;
  ndcg5: number;
  map: number;
}

/** Une recherche = un cours de Poly dans une université. */
export const cleRecherche = (e: Pick<Exemple, 'p' | 'h'>, universites: readonly string[]): string => `${e.p}|${universites[e.h]}`;

function grouper<T>(l: readonly T[], cle: (x: T, i: number) => string): T[][] {
  const m = new Map<string, T[]>();
  l.forEach((x, i) => {
    const k = cle(x, i);
    const g = m.get(k);
    if (g) g.push(x);
    else m.set(k, [x]);
  });
  return [...m.values()];
}

export function qualite(ex: readonly Exemple[], notes: readonly number[], universites: readonly string[]): Qualite {
  const y = ex.map((e) => e.bonne);
  const bonnes = ex.flatMap((e, i) => (e.bonne ? [i] : []));
  const recherches = grouper(ex.map((e, i) => ({ e, s: notes[i] })), ({ e }) => cleRecherche(e, universites))
    .filter((l) => l.some(({ e }) => e.bonne))
    // À égalité de note, l'ordre est pessimiste : la moins bonne d'abord.
    .map((l) => [...l].sort((a, b) => b.s - a.s || a.e.gain - b.e.gain).map(({ e }) => Math.max(0, e.gain - 1)));
  return {
    auc: auc(y, notes),
    ap: precisionMoyenne(y, notes),
    aucElevee: auc(bonnes.map((i) => Number(ex[i].gain === 3)), bonnes.map((i) => notes[i])),
    p1: moyenne(recherches.map((c) => precisionA(c, 1))),
    mrr: moyenne(recherches.map(inverseDuRang)),
    ndcg5: moyenne(recherches.map((c) => ndcg(c, 5))),
    map: moyenne(recherches.map((c) => precisionMoyenne(c.map((g) => Number(g > 0)), c.map((_, i) => -i)))),
  };
}

export const RANGS = [1, 3, 5, 10, 20] as const;

/**
 * Le rappel parmi TOUS les cours de l'université, lus ou non : sur les bonnes paires connues, combien sont dans les k premiers.
 * Un cours non lu mieux classé compte comme une erreur : la mesure est donc un minimum.
 */
export function rappels(ex: readonly Exemple[], note: (p: number, h: number) => number, universites: readonly string[]): number[] {
  const cours = new Map<string, number[]>();
  universites.forEach((u, h) => cours.set(u, [...(cours.get(u) ?? []), h]));
  const recherches = grouper(ex.filter((e) => e.bonne), (e) => cleRecherche(e, universites));
  const classees = recherches.map((l) => {
    const { p } = l[0];
    const bons = new Set(l.map((e) => e.h));
    return cours
      .get(universites[l[0].h])!
      .map((h) => ({ s: note(p, h), g: Number(bons.has(h)) }))
      .sort((a, b) => b.s - a.s || a.g - b.g)
      .map((x) => x.g);
  });
  return RANGS.map((k) => moyenne(classees.map((c) => rappelA(c, k))));
}

export interface Seuils {
  forte: number;
  probable: number;
  possible: number;
}

/**
 * Les seuils, tirés des probabilités de validation croisée :
 * - `forte` : le plus bas à partir duquel les paires sont bonnes aussi souvent que deux juges sont d'accord (`accord`) ;
 * - `probable` : 0,5, plus de chances que non, ce qui a un sens parce que la probabilité est calibrée ;
 * - `possible` : le plus haut qui garde encore 95 % des bonnes paires.
 */
export function seuils(y: readonly number[], p: readonly number[], accord: number, rappelVise = 0.95): Seuils {
  const ordre = p.map((_, i) => i).sort((a, b) => p[b] - p[a]);
  const total = y.reduce((n, v) => n + v, 0);
  let forte = 1;
  let possible = 0;
  let bonnes = 0;
  ordre.forEach((i, rang) => {
    bonnes += y[i];
    if (bonnes / (rang + 1) >= accord) forte = p[i];
    if (possible === 0 && bonnes >= rappelVise * total) possible = p[i];
  });
  return { forte: Math.max(forte, 0.5), probable: 0.5, possible: Math.min(possible, 0.5) };
}

export interface Intervalle {
  bas: number;
  median: number;
  haut: number;
}

/** Hasard fixé (mulberry32) : la même suite de nombres entre 0 et 1 pour la même graine. */
export function hasard(graine: number): () => number {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Intervalle à 95 % de l'écart entre deux notes, en retirant au hasard des universités entières : les paires d'une même
 * université se ressemblent trop pour compter comme indépendantes. Hasard fixé : le même résultat à chaque fois.
 */
export function ecartBootstrap(groupes: readonly string[], ecart: (indices: number[]) => number, tirages = 200): Intervalle {
  const parGroupe = [...new Set(groupes)].map((g) => groupes.flatMap((x, i) => (x === g ? [i] : [])));
  const tirer = hasard(20261225);
  const v = Array.from({ length: tirages }, () => ecart(parGroupe.flatMap(() => parGroupe[Math.floor(tirer() * parGroupe.length)]))).sort((a, b) => a - b);
  const q = (x: number): number => v[Math.min(v.length - 1, Math.floor(x * v.length))];
  return { bas: q(0.025), median: q(0.5), haut: q(0.975) };
}

/** Fusion de rangs (RRF) : la somme de 1 / (60 + rang) dans chaque classement. 60 est la constante de l'article d'origine. */
export function fusionDeRangs(classements: readonly ((h: number) => number)[], cours: readonly number[]): Map<number, number> {
  const total = new Map(cours.map((h) => [h, 0]));
  for (const note of classements) {
    [...cours].sort((a, b) => note(b) - note(a)).forEach((h, rang) => total.set(h, total.get(h)! + 1 / (61 + rang)));
  }
  return total;
}

export const calibration = (y: readonly number[], p: readonly number[]): { brier: number; ece: number } => ({ brier: brier(y, p), ece: erreurCalibration(y, p) });
