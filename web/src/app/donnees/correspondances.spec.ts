import { describe, expect, it } from 'vitest';
import { CORRESPONDANCES, GRILLE } from '../../testing/donnees-exemple';
import { parCours, recommandations, separerCorrespondances } from './correspondances';

const paires = CORRESPONDANCES.correspondances;
const cle = (c: { sigle: string; coursHote: string }) => `${c.sigle}/${c.coursHote}`;

describe('separerCorrespondances', () => {
  it('garde les sigles choisis et suit l’avis de la relecture, pas le %', () => {
    const { equivalentes, aPart } = separerCorrespondances(paires, ['EXM1000', 'EXM2000']);
    // EXM2000/h1 : 25 %, jugée moyenne ; EXM2000/h2 : 100 %, pas encore relue.
    expect(equivalentes.map(cle)).toEqual(['EXM1000/h1', 'EXM2000/h1']);
    expect(aPart.map(cle)).toEqual(['EXM1000/h2', 'EXM2000/h2']);
  });

  it('à avis égal, le % le plus haut vient d’abord ; une équivalence à 10 % est proposée', () => {
    const p = (coursHote: string, pourcentage: number) => ({ ...paires[0], sigle: 'A', coursHote, pourcentage });
    const { equivalentes } = separerCorrespondances([p('x', 10), p('y', 40), p('z', 60)], ['A']);
    expect(equivalentes.map((c) => c.coursHote)).toEqual(['z', 'y', 'x']);
  });

  it('ne donne rien sans sigle choisi', () => {
    expect(separerCorrespondances(paires, [])).toEqual({ equivalentes: [], aPart: [], ecartees: [] });
  });
});

describe('recommandations', () => {
  const sigles = GRILLE.cours.map((c) => c.sigle);

  it('propose les équivalences des cours ni choisis ni déjà complétés', () => {
    const r = recommandations(paires, sigles, { dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM2000'] });
    expect(r.map(cle)).toEqual(['EXM3000/h1']);
  });

  it('ne propose ni une paire faible ni une paire non relue, et met la meilleure d’abord', () => {
    const r = recommandations(paires, sigles, { dejaCompletes: [], aFaireEnEchange: [] });
    // EXM3000 a un % plus haut, mais son cours d'accueil est absent des listes de 2026 : à avis égal, il passe après.
    expect(r.map(cle)).toEqual(['EXM1000/h1', 'EXM2000/h1', 'EXM3000/h1']);
  });

  it('ignore les cours hors de la grille', () => {
    expect(recommandations(paires, ['EXM3000'], { dejaCompletes: [], aFaireEnEchange: [] }).map(cle)).toEqual(['EXM3000/h1']);
  });
});

describe('parCours', () => {
  it('regroupe par cours de Poly dans l’ordre donné, le meilleur avis d’abord', () => {
    const groupes = parCours(paires, ['EXM2000', 'EXM9999', 'EXM1000']);
    expect(groupes.map((g) => [g.sigle, g.paires.map((p) => p.coursHote)])).toEqual([
      ['EXM2000', ['h1', 'h2']],
      ['EXM9999', []],
      ['EXM1000', ['h1', 'h2']],
    ]);
  });
});

describe('relecture', () => {
  const relecture = { jugement: 'pas-equivalent' as const, raison: 'Raison d’exemple.', relueLe: '2000-01-01' };
  const relues = paires.map((p) => (p.sigle === 'EXM2000' ? { ...p, relecture } : p));

  it('une paire jugée non équivalente sort des listes et des recommandations, et va dans les écartées', () => {
    const r = separerCorrespondances(relues, ['EXM1000', 'EXM2000']);
    expect([...r.equivalentes, ...r.aPart].some((p) => p.sigle === 'EXM2000')).toBe(false);
    expect(r.ecartees.map(cle)).toEqual(['EXM2000/h2', 'EXM2000/h1']);
    expect(recommandations(relues, ['EXM2000', 'EXM3000'], { dejaCompletes: [], aFaireEnEchange: [] }).map(cle)).toEqual(['EXM3000/h1']);
  });
});
