import { describe, expect, it } from 'vitest';
import { calibration, ecartBootstrap, fusionDeRangs, hasard, qualite, rappels, seuils } from './banc.js';
import type { Exemple } from './exemples.js';
import { auc, brier, erreurCalibration, fiabilite, inverseDuRang, kappaPondere, moyenne, ndcg, precisionA, precisionMoyenne, rappelA } from './mesures.js';
import { contributions, entrainer, logit, plisParGroupe, probabilite, validationCroisee } from './modele.js';

describe('mesures', () => {
  it('AUC : 1 si tout est bien classé, ½ si tout est à égalité, NaN sans bonne ou mauvaise paire', () => {
    expect(auc([0, 0, 1, 1], [1, 2, 3, 4])).toBe(1);
    expect(auc([1, 1, 0, 0], [1, 2, 3, 4])).toBe(0);
    expect(auc([0, 1, 0, 1], [5, 5, 5, 5])).toBe(0.5);
    expect(auc([0, 1, 0, 1], [1, 2, 3, 4])).toBe(0.75);
    expect(auc([1, 1], [1, 2])).toBeNaN();
  });

  it('précision moyenne, pessimiste à égalité', () => {
    expect(precisionMoyenne([1, 0, 1], [3, 2, 1])).toBeCloseTo((1 + 2 / 3) / 2);
    expect(precisionMoyenne([1, 0], [1, 1])).toBe(0.5);
    expect(precisionMoyenne([0, 0], [1, 2])).toBeNaN();
  });

  it('Brier et calibration', () => {
    expect(brier([1, 0], [1, 0])).toBe(0);
    expect(brier([1, 0], [0.5, 0.5])).toBe(0.25);
    expect(erreurCalibration([1, 0, 1, 0], [0.55, 0.55, 0.55, 0.55])).toBeCloseTo(0.05);
    expect(fiabilite([1], [1]).at(-1)).toMatchObject({ n: 1, observee: 1 });
    expect(calibration([1, 0], [1, 0])).toEqual({ brier: 0, ece: 0 });
  });

  it('mesures de classement', () => {
    const c = [0, 3, 0, 1];
    expect(rappelA(c, 2)).toBe(0.5);
    expect(rappelA(c, 2, 4)).toBe(0.25);
    expect(precisionA(c, 2)).toBe(0.5);
    expect(inverseDuRang(c)).toBe(0.5);
    expect(inverseDuRang([0, 0])).toBe(0);
    expect(ndcg([3, 1, 0], 3)).toBe(1);
    expect(ndcg(c, 4)).toBeLessThan(1);
    expect(ndcg([0, 0], 2)).toBeNaN();
    expect(moyenne([1, Number.NaN, 3])).toBe(2);
  });

  it('kappa pondéré : 1 si les avis sont les mêmes, 0 au hasard, et un grand écart coûte plus', () => {
    expect(kappaPondere([0, 1, 2, 3], [0, 1, 2, 3], 4)).toBe(1);
    expect(kappaPondere([0, 0, 1, 1], [0, 1, 0, 1], 2)).toBe(0);
    expect(kappaPondere([0, 1, 2, 3], [1, 1, 2, 3], 4)).toBeGreaterThan(kappaPondere([0, 1, 2, 3], [3, 1, 2, 3], 4));
  });
});

/** Exemples dont la vraie probabilité est connue : logit = 2a - 1, le signal « b » ne dit rien. */
function tirer(n: number): { x: number[][]; y: number[] } {
  const al = hasard(9);
  const x = Array.from({ length: n }, () => [al() * 4 - 2, al()]);
  return { x, y: x.map(([a]) => Number(al() < 1 / (1 + Math.exp(-(2 * a - 1))))) };
}

describe('régression logistique', () => {
  const { x, y } = tirer(4000);
  const m = entrainer(['a', 'b'], x, y);

  it('retrouve la règle qui a fait les exemples', () => {
    expect(m.poids[0] / m.ecarts[0]).toBeCloseTo(2, 0);
    expect(Math.abs(m.poids[1])).toBeLessThan(0.15);
    expect(probabilite(m, [0.5, 0.5])).toBeCloseTo(0.5, 1);
  });

  it('les contributions et le biais redonnent la note', () => {
    expect(contributions(m, x[3]).reduce((n, v) => n + v, m.biais)).toBeCloseTo(logit(m, x[3]), 10);
  });

  it('est déterministe, et ne plante ni sur un signal constant ni sur des exemples séparables', () => {
    expect(entrainer(['a', 'b'], x, y)).toEqual(m);
    const separable = entrainer(['a', 'fixe'], [[0, 7], [1, 7], [2, 7], [3, 7]], [0, 0, 1, 1]);
    expect(separable.poids.every(Number.isFinite)).toBe(true);
    expect(probabilite(separable, [3, 7])).toBeGreaterThan(probabilite(separable, [0, 7]));
  });

  it('garde un groupe entier dans un seul pli, et des plis de taille proche', () => {
    const groupes = ['a', 'a', 'a', 'b', 'b', 'c', 'c', 'd'];
    const plis = plisParGroupe(groupes, 2);
    groupes.forEach((g, i) => expect(plis[i]).toBe(plis[groupes.indexOf(g)]));
    expect(plis.filter((p) => p === 0)).toHaveLength(4);
  });

  it('en validation croisée, un groupe n’est jamais noté par un modèle qui l’a vu', () => {
    // Le signal est le numéro du groupe : appris sans lui, il ne peut pas être deviné.
    const groupes = Array.from({ length: 40 }, (_, i) => `g${i % 4}`);
    const p = validationCroisee(['a'], groupes.map((g) => [Number(g === 'g0')]), groupes.map((g) => Number(g === 'g0')), groupes, 4);
    groupes.forEach((g, i) => g === 'g0' && expect(p[i]).toBeLessThan(0.5));
  });
});

const ex = (p: number, h: number, gain: number): Exemple => ({ p, h, avis: [gain], gain, bonne: Number(gain >= 2), temoin: false });

describe('banc d’essai', () => {
  const universites = ['u', 'u', 'u', 'v', 'v'];

  it('mesure chaque recherche à part, et saute celles sans bonne paire', () => {
    const lus = [ex(0, 0, 3), ex(0, 1, 0), ex(0, 3, 1), ex(0, 4, 0)];
    const q = qualite(lus, [0.9, 0.1, 0.95, 0.2], universites);
    expect([q.p1, q.mrr, q.ndcg5, q.map]).toEqual([1, 1, 1, 1]);
    expect(q.auc).toBeCloseTo(2 / 3);
    expect(qualite(lus, [0.1, 0.9, 0, 0], universites)).toMatchObject({ p1: 0, mrr: 0.5 });
  });

  it('cherche parmi tous les cours de l’université, lus ou non', () => {
    // Le cours 2, jamais lu, passe devant le bon : le rappel à 1 tombe à 0.
    expect(rappels([ex(0, 0, 2)], (_, h) => [0.5, 0.1, 0.9, 1, 1][h], universites).slice(0, 2)).toEqual([0, 1]);
  });

  it('tire les seuils des paires : précision voulue pour « forte », 95 % des bonnes pour « possible »', () => {
    const p = Array.from({ length: 100 }, (_, i) => 1 - i / 100);
    const y = p.map((v, i) => Number(v > 0.8 || i % 10 === 0));
    const s = seuils(y, p, 0.9);
    const ids = p.flatMap((v, i) => (v >= s.forte ? [i] : []));
    expect(moyenne(ids.map((i) => y[i]))).toBeGreaterThanOrEqual(0.9);
    expect(s.probable).toBe(0.5);
    expect(s.possible).toBeLessThanOrEqual(s.probable);
    const gardees = y.filter((v, i) => v && p[i] >= s.possible).length;
    expect(gardees / y.filter(Boolean).length).toBeGreaterThanOrEqual(0.95);
  });

  it('l’intervalle tire des groupes entiers et donne toujours le même résultat', () => {
    const groupes = ['a', 'a', 'b', 'c'];
    const vus: number[][] = [];
    const un = ecartBootstrap(groupes, (ids) => (vus.push(ids), ids.length));
    expect(ecartBootstrap(groupes, (ids) => ids.length)).toEqual(un);
    for (const ids of vus) expect(ids.filter((i) => i === 0).length).toBe(ids.filter((i) => i === 1).length);
    expect(un.bas).toBeLessThanOrEqual(un.median);
  });

  it('la fusion de rangs préfère un cours bien classé partout', () => {
    const f = fusionDeRangs([(h) => [3, 2, 1][h], (h) => [1, 2, 0][h]], [0, 1, 2]);
    expect(f.get(0)).toBeCloseTo(1 / 61 + 1 / 62);
    expect(f.get(2)!).toBeLessThan(f.get(1)!);
  });
});
