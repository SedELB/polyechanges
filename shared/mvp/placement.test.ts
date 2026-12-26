import { describe, expect, it } from 'vitest';
import type { Correspondance, JugementRelecture } from './contrat.js';
import { comparerPaires, estPubliee, placeDe } from './placement.js';

const paire = (pourcentage: number, jugement: JugementRelecture | null, coursHote = 'h'): Correspondance => ({
  sigle: 'EXM1000', coursHote, pourcentage, notionsCouvertes: [], notionsManquantes: [],
  poly: { credits: 3, heures: null }, hote: { credits: 3, heures: null },
  relecture: jugement && { jugement, raison: 'Raison d’exemple.', relueLe: '2000-01-01' },
});

describe('place d’une paire', () => {
  it('suit l’avis de la relecture, jamais le %', () => {
    expect(placeDe(paire(10, 'elevee'))).toBe('equivalente');
    expect(placeDe(paire(10, 'moyenne'))).toBe('equivalente');
    expect(placeDe(paire(90, 'faible'))).toBe('a-part');
    expect(placeDe(paire(90, null))).toBe('a-part');
    expect(placeDe(paire(90, 'pas-equivalent'))).toBe('ecartee');
  });

  it('trie par avis, puis par % décroissant ; une paire non relue vient après les faibles', () => {
    const liste = [paire(80, null, 'e'), paire(90, 'faible', 'd'), paire(30, 'moyenne', 'c'), paire(60, 'moyenne', 'b'), paire(10, 'elevee', 'a')];
    expect(liste.sort(comparerPaires).map((p) => p.coursHote)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('à avis égal, met d’abord le cours vu dans une liste de cours donnés', () => {
    const liste = [{ ...paire(90, 'moyenne', 'catalogue'), horsListe: true as const }, paire(30, 'moyenne', 'donne'), { ...paire(20, 'elevee', 'mieux'), horsListe: true as const }];
    expect(liste.sort(comparerPaires).map((p) => p.coursHote)).toEqual(['mieux', 'donne', 'catalogue']);
  });
});

describe('ordre à avis égal, avec le moteur', () => {
  it('suit la compatibilité avant le %, mais jamais avant l’avis ni la liste des cours donnés', () => {
    const liste = [
      { ...paire(90, 'moyenne', 'c'), compatibilite: 0.4 },
      { ...paire(30, 'moyenne', 'b'), compatibilite: 0.9 },
      { ...paire(5, 'elevee', 'a'), compatibilite: 0.1 },
      { ...paire(95, 'moyenne', 'd'), compatibilite: 0.99, horsListe: true as const },
      { ...paire(95, 'faible', 'e'), compatibilite: 0.99 },
    ];
    expect(liste.sort(comparerPaires).map((p) => p.coursHote)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('une comparaison directe passe avant la compatibilité, jamais avant l’avis ni la liste des cours donnés', () => {
    const liste = [
      { ...paire(50, 'moyenne', 'c'), compatibilite: 0.9 },
      { ...paire(50, 'moyenne', 'b'), compatibilite: 0.2, ordre: 0.9005 },
      { ...paire(50, 'moyenne', 'd'), compatibilite: 0.2, ordre: 0.99, horsListe: true as const },
      { ...paire(50, 'elevee', 'a'), compatibilite: 0.1 },
    ];
    expect(liste.sort(comparerPaires).map((p) => p.coursHote)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('range comme avant les fichiers écrits sans compatibilité', () => {
    expect([paire(30, 'moyenne', 'b'), paire(60, 'moyenne', 'a')].sort(comparerPaires).map((p) => p.coursHote)).toEqual(['a', 'b']);
  });

  it('ne change ni la place ni la publication d’une paire', () => {
    expect(placeDe({ ...paire(90, 'pas-equivalent'), compatibilite: 0.99 } as Correspondance)).toBe('ecartee');
    expect(estPubliee({ ...paire(10, null), compatibilite: 0.99 } as Correspondance)).toBe(false);
  });
});

describe('publication d’une paire', () => {
  it('à partir de 25 %, quel que soit l’avis', () => {
    expect([null, 'pas-equivalent', 'faible', 'elevee'].map((j) => estPubliee(paire(25, j as JugementRelecture | null)))).toEqual([true, true, true, true]);
  });

  it('sous 25 %, seulement si la relecture lui trouve une équivalence, même faible', () => {
    expect(['elevee', 'moyenne', 'faible', 'pas-equivalent', null].map((j) => estPubliee(paire(24.9, j as JugementRelecture | null)))).toEqual([
      true, true, true, false, false,
    ]);
  });

  it('sous 25 %, aussi quand c’est le cours le plus proche d’une université sans rien de mieux', () => {
    expect(estPubliee({ ...paire(0, 'pas-equivalent'), plusProche: true })).toBe(true);
  });
});
