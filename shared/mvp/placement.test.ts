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
