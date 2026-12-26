import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { comparerPaires, type Correspondance, FICHIERS, type FichierEquivalences, type JugementRelecture } from '../../shared/mvp/index.js';
import { DOSSIER_SORTIE } from '../mvp/config.js';
import { appliquerComparaisons, type Comparaison, COMPARAISONS, lireComparaisons } from './comparaisons.js';

const paire = (coursHote: string, compatibilite: number, jugement: JugementRelecture = 'moyenne', sigle = 'INF1'): Correspondance =>
  ({ sigle, coursHote, compatibilite, pourcentage: 50, relecture: { jugement, raison: '', relueLe: '2026-12-25' } }) as Correspondance;
const lue = (devant: string, derriere: string): Comparaison =>
  ({ sigle: 'INF1', universite: 'u', devant, derriere, raison: 'r', empreintes: { devant: `e${devant}`, derriere: `e${derriere}` } });
const ranger = (paires: Correspondance[], c: Comparaison[], empreinte = (_: string, cours: string) => `e${cours}`) => {
  const r = appliquerComparaisons('u', paires, c, empreinte);
  return { codes: [...r.paires].sort(comparerPaires).map((p) => p.coursHote), perimees: r.perimees.length };
};

describe('comparaison directe de deux cours', () => {
  it('met le cours préféré devant l’autre, sans toucher à la probabilité du moteur', () => {
    const paires = [paire('a', 0.9), paire('b', 0.8), paire('c', 0.2)];
    expect(ranger(paires, [lue('c', 'a')])).toEqual({ codes: ['c', 'a', 'b'], perimees: 0 });
    expect(appliquerComparaisons('u', paires, [lue('c', 'a')], (_, x) => `e${x}`).paires.map((p) => p.compatibilite)).toEqual([0.9, 0.8, 0.2]);
  });

  it('ne change rien quand le moteur les range déjà ainsi', () => {
    const paires = [paire('a', 0.9), paire('b', 0.8)];
    expect(appliquerComparaisons('u', paires, [lue('a', 'b')], (_, x) => `e${x}`).paires).toEqual(paires);
  });

  it('ne passe jamais devant un meilleur avis des juges', () => {
    expect(ranger([paire('a', 0.5, 'elevee'), paire('b', 0.4)], [lue('b', 'a')]).codes).toEqual(['a', 'b']);
  });

  it('ne vaut que pour ce cours de Poly et cette université', () => {
    expect(ranger([paire('a', 0.9), paire('b', 0.8)], [{ ...lue('b', 'a'), universite: 'autre' }, { ...lue('b', 'a'), sigle: 'INF2' }]).codes).toEqual(['a', 'b']);
  });

  it('ne vaut plus, et le dit, quand une des deux descriptions a changé', () => {
    expect(ranger([paire('a', 0.9), paire('b', 0.8)], [lue('b', 'a')], (_, x) => (x === 'a' ? 'nouveau' : `e${x}`))).toEqual({ codes: ['a', 'b'], perimees: 1 });
  });
});

describe('comparaisons enregistrées', () => {
  it('sont suivies par la page « Équivalences »', () => {
    const { paires } = lireComparaisons();
    expect(paires.length, COMPARAISONS).toBeGreaterThan(0);
    for (const c of paires) {
      const { equivalents } = JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.equivalencesDe(c.sigle)), 'utf8')) as FichierEquivalences;
      const codes = equivalents.filter((e) => e.universite === c.universite).map((e) => e.code);
      expect(codes, `${c.sigle} ${c.universite}`).toEqual(expect.arrayContaining([c.devant, c.derriere]));
      expect(codes.indexOf(c.devant), `${c.sigle} ${c.universite}`).toBeLessThan(codes.indexOf(c.derriere));
    }
  });
});
