import { describe, expect, it } from 'vitest';
import { accord } from './accord.js';

describe('accord', () => {
  it('compte les avis identiques et corrige du hasard', () => {
    const p = [
      { calcule: 'elevee', juge: 'elevee' },
      { calcule: 'pas_equivalent', juge: 'pas_equivalent' },
      { calcule: 'pas_equivalent', juge: 'pas_equivalent' },
      { calcule: 'pas_equivalent', juge: 'elevee' },
    ] as const;
    expect(accord(p)).toEqual({ accord: 0.75, kappa: 0.5 });
  });

  it('sans paire, ou quand tout est pareil, ne divise pas par zéro', () => {
    expect(accord([])).toEqual({ accord: 0, kappa: 0 });
    expect(accord([{ calcule: 'faible', juge: 'faible' }])).toEqual({ accord: 1, kappa: 0 });
  });
});
