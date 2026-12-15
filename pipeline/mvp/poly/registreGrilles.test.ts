import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGISTRE_GRILLES } from '../config.js';
import { lireCopie, lireRegistre } from './registreGrilles.js';

describe('registre des grilles LOG (data/mvp/grilles-LOG.json)', () => {
  const registre = lireRegistre(REGISTRE_GRILLES);

  it('couvre les 5 dernières cohortes, 28 grilles, chacune sur share.polymtl.ca', () => {
    expect(new Set(registre.grilles.map((g) => g.cohorte))).toEqual(
      new Set(['A2022-H2023', 'A2023-H2024', 'A2024-H2025', 'A2025-H2026', 'A2026-H2027']),
    );
    expect(registre.grilles).toHaveLength(28);
    for (const g of registre.grilles) {
      expect(new URL(g.url).hostname).toBe('share.polymtl.ca');
      expect(g.fichier).toBe(`data/raw/poly-grilles/${g.sha256}.pdf`);
    }
  });

  it('n’a pas deux fois la même concentration dans une cohorte', () => {
    const cles = registre.grilles.map((g) => `${g.cohorte}/${g.concentration}`);
    expect(new Set(cles).size).toBe(cles.length);
  });

  // Les copies brutes ne sont pas versionnées : ce test ne tourne que sur un poste qui les a.
  const presentes = registre.grilles.filter((g) => existsSync(g.fichier));
  it.skipIf(presentes.length === 0)('les copies brutes présentes ont l’empreinte du registre et sont des PDF', () => {
    for (const g of presentes) {
      expect(lireCopie(g).subarray(0, 5).toString('latin1')).toBe('%PDF-');
    }
  });

  it('refuse une copie modifiée', () => {
    const g = registre.grilles[0];
    expect(() => lireCopie({ ...g, sha256: '0'.repeat(64), fichier: 'package.json' })).toThrow(/a changé/);
  });
});
