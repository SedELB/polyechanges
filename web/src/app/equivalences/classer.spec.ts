import type { CoursPolyResume, Equivalent, FichierEquivalences } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { classer } from './classer';

const cours = (sigle: string): CoursPolyResume => ({ sigle, titre: sigle, credits: 3, origine: 'grille', raison: null, equivalents: 1, elevees: 0, universites: 1, pays: {} });
const eq = (universite: string, code: string, reste: Partial<Equivalent> = {}): Equivalent => ({
  universite, code, titre: code, credits: null, heures: null, niveau: null, lien: null, avis: 'moyenne', raison: '', pourcentage: 50, ...reste,
});
const fichiers = (f: Record<string, [Equivalent[], Equivalent[]?]>): Map<string, FichierEquivalences> =>
  new Map(Object.entries(f).map(([sigle, [equivalents, pistes = []]]) => [sigle, { sigle, notions: [], equivalents, pistes }]));
const abrege = (u: ReturnType<typeof classer>) => u.map((x) => [x.id, x.bons, x.lignes.map((l) => (l.bon ? l.hote?.code : `(${l.hote?.code ?? '-'})`)).join(' ')]);

describe('classer', () => {
  const [A, B, C] = ['A', 'B', 'C'].map(cours);

  it('met d’abord les universités qui couvrent le plus de cours, puis les équivalences élevées', () => {
    const f = fichiers({
      A: [[eq('u1', 'x'), eq('u2', 'x'), eq('u3', 'x', { avis: 'elevee' })]],
      B: [[eq('u2', 'y'), eq('u3', 'y')], [eq('u1', 'faible', { avis: 'faible' })]],
    });
    expect(abrege(classer([A, B], f))).toEqual([['u3', 2, 'x y'], ['u2', 2, 'x y'], ['u1', 1, 'x (faible)']]);
  });

  it('un cours d’accueil ne remplace qu’un cours de Poly, et laisse sa place si l’autre en a besoin', () => {
    // A prend d'abord « x » ; B n'a que lui, donc A passe à « y ».
    expect(abrege(classer([A, B], fichiers({ A: [[eq('u', 'x'), eq('u', 'y')]], B: [[eq('u', 'x')]] })))).toEqual([['u', 2, 'y x']]);
    const [u] = classer([A, B], fichiers({ A: [[eq('u', 'x')]], B: [[eq('u', 'x')]] }));
    expect([u.bons, u.lignes[1].bon, u.lignes[1].pris]).toEqual([1, false, 'A']);
    // Trois cours en chaîne.
    const chaine = fichiers({ A: [[eq('u', 'x'), eq('u', 'y')]], B: [[eq('u', 'y'), eq('u', 'z')]], C: [[eq('u', 'x')]] });
    expect(classer([A, B, C], chaine)[0].bons).toBe(3);
  });

  it('en français seulement : le dit quand le cours existe dans une autre langue', () => {
    const f = fichiers({ A: [[eq('u', 'x', { langues: ['fr'] })]], B: [[eq('u', 'y', { langues: ['en'] })]] });
    const [u] = classer([A, B], f, true);
    expect([u.bons, u.lignes[1].hote?.code, u.lignes[1].pasEnFrancais]).toEqual([1, 'y', true]);
  });

  it('laisse de côté un cours pas encore lu, et ne propose rien sans bonne équivalence', () => {
    expect(classer([A, B], fichiers({ A: [[eq('u', 'x')]] }))[0].lignes).toHaveLength(1);
    expect(classer([A], fichiers({ A: [[], [eq('u', 'x', { avis: 'faible' })]] }))).toEqual([]);
  });
});
