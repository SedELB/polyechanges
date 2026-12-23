import { describe, expect, it } from 'vitest';
import type { Correspondance, JugementRelecture } from '../../../shared/mvp/index.js';
import { marquerPlusProches } from './plusProche.js';

const paire = (sigle: string, coursHote: string, jugement: JugementRelecture | null): Correspondance => ({
  sigle, coursHote, pourcentage: 0, notionsCouvertes: [], notionsManquantes: [],
  poly: { credits: 3, heures: null }, hote: { credits: 3, heures: null },
  relecture: jugement && { jugement, raison: 'Raison d’exemple.', relueLe: '2000-01-01' },
});
const valeurs: Record<string, number> = { a: 0.2, b: 0.6, c: 0.4 };
const marques = (paires: Correspondance[]) => marquerPlusProches(paires, (_, h) => valeurs[h]).filter((c) => c.plusProche).map((c) => `${c.sigle} ${c.coursHote}`);

describe('le cours le plus proche d’une université sans équivalent', () => {
  it('est celui dont la description ressemble le plus, un seul par cours de Poly', () => {
    expect(marques([paire('X', 'a', 'pas-equivalent'), paire('X', 'b', 'pas-equivalent'), paire('Y', 'c', 'pas-equivalent')])).toEqual(['X b', 'Y c']);
  });

  it('n’existe pas quand l’université a un équivalent, même faible', () => {
    for (const j of ['elevee', 'moyenne', 'faible'] as const) expect(marques([paire('X', 'a', j), paire('X', 'b', 'pas-equivalent')])).toEqual([]);
  });

  it('n’est pas remplacé par un cours plus éloigné quand il n’a pas été relu', () => {
    expect(marques([paire('X', 'b', null), paire('X', 'c', 'pas-equivalent')])).toEqual([]);
  });

  it('à égalité, est celui qui a été relu', () => {
    expect(marquerPlusProches([paire('X', 'a', null), paire('X', 'b', 'pas-equivalent')], () => 0.3).map((c) => c.plusProche)).toEqual([undefined, true]);
  });
});
