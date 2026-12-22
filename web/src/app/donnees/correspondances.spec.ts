import { describe, expect, it } from 'vitest';
import { CORRESPONDANCES, GRILLE } from '../../testing/donnees-exemple';
import { parCours, recommandations, separerCorrespondances } from './correspondances';

const paires = CORRESPONDANCES.correspondances;
const cle = (c: { sigle: string; coursHote: string }) => `${c.sigle}/${c.coursHote}`;

describe('separerCorrespondances', () => {
  it('garde les sigles choisis et met à part de 25 à 50 %', () => {
    const { auDessus, aPart } = separerCorrespondances(paires, ['EXM1000', 'EXM2000']);
    expect(auDessus.map(cle)).toEqual(['EXM1000/h1', 'EXM2000/h2']);
    expect(aPart.map(cle)).toEqual(['EXM1000/h2', 'EXM2000/h1']);
  });

  it('retire les paires sous 25 % et trie celles de 25 à 50 % par % décroissant', () => {
    const p = (sigle: string, coursHote: string, pourcentage: number) => ({ ...paires[0], sigle, coursHote, pourcentage });
    const liste = [p('A', 'x', 24.9), p('A', 'y', 25), p('A', 'z', 40), p('A', 'w', 50), p('A', 'v', 50.1)];
    const { auDessus, aPart } = separerCorrespondances(liste, ['A']);
    expect(auDessus.map((c) => c.coursHote)).toEqual(['v']);
    expect(aPart.map((c) => c.coursHote)).toEqual(['w', 'z', 'y']);
  });

  it('ne donne rien sans sigle choisi', () => {
    expect(separerCorrespondances(paires, [])).toEqual({ auDessus: [], aPart: [], ecartees: [] });
  });
});

describe('recommandations', () => {
  const sigles = GRILLE.cours.map((c) => c.sigle);

  it('propose les paires à plus de 50 % des cours ni choisis ni déjà complétés', () => {
    const r = recommandations(paires, sigles, { dejaCompletes: ['EXM1000'], aFaireEnEchange: ['EXM2000'] });
    expect(r.map(cle)).toEqual(['EXM3000/h1']);
  });

  it('ne propose rien à 50 % ou moins', () => {
    const r = recommandations(paires, sigles, { dejaCompletes: [], aFaireEnEchange: [] });
    expect(r.every((c) => c.pourcentage > 50)).toBe(true);
    expect(r.map(cle)).toEqual(['EXM1000/h1', 'EXM2000/h2', 'EXM3000/h1']);
  });

  it('ignore les cours hors de la grille', () => {
    expect(recommandations(paires, ['EXM3000'], { dejaCompletes: [], aFaireEnEchange: [] }).map(cle)).toEqual(['EXM3000/h1']);
  });
});

describe('parCours', () => {
  it('regroupe par cours de Poly dans l’ordre donné, chaque groupe trié par % décroissant', () => {
    const groupes = parCours(paires, ['EXM2000', 'EXM9999', 'EXM1000']);
    expect(groupes.map((g) => [g.sigle, g.paires.map((p) => p.coursHote)])).toEqual([
      ['EXM2000', ['h2', 'h1']],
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
    expect([...r.auDessus, ...r.aPart].some((p) => p.sigle === 'EXM2000')).toBe(false);
    expect(r.ecartees.map(cle)).toEqual(['EXM2000/h2', 'EXM2000/h1']);
    expect(recommandations(relues, ['EXM2000', 'EXM3000'], { dejaCompletes: [], aFaireEnEchange: [] }).map(cle)).toEqual(['EXM3000/h1']);
  });
});
