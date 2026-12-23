import { describe, expect, it } from 'vitest';
import { FICHIERS } from './fichiers.js';

describe('FICHIERS', () => {
  it('donne un chemin par fichier attendu', () => {
    expect(FICHIERS.programmes()).toBe('programmes.json');
    expect(FICHIERS.cohortes('LOG')).toBe('cohortes/LOG.json');
    expect(FICHIERS.grille('LOG', 'A2026-H2027', 'classique')).toBe('grilles/LOG/A2026-H2027/classique.json');
    expect(FICHIERS.options('LOG')).toBe('options/LOG.json');
    expect(FICHIERS.universites()).toBe('universites.json');
    expect(FICHIERS.coursHotes('kaist-kr')).toBe('cours-hotes/kaist-kr.json');
    expect(FICHIERS.correspondances('kaist-kr')).toBe('correspondances/kaist-kr.json');
    expect(FICHIERS.correspondancesAuChoix('kaist-kr')).toBe('correspondances-choix/kaist-kr.json');
  });

  it.each(['', '..', '.', 'a/b', 'a\\b', 'é', 'a b', '%2e%2e'])('refuse l’identifiant « %s »', (id) => {
    expect(() => FICHIERS.cohortes(id)).toThrow(/Identifiant invalide/);
  });
});
