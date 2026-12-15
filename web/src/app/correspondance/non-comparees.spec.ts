import type { ComparaisonCoursHote, CoursHote } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { COURS_HOTES } from '../../testing/donnees-exemple';
import { nonComparees } from './non-comparees';

const cours = (code: string, comparaison: ComparaisonCoursHote): CoursHote => ({
  ...COURS_HOTES.cours[0],
  id: code,
  code,
  comparaison,
});

describe('nonComparees', () => {
  it('ne dit rien quand tous les cours sont comparés', () => {
    expect(nonComparees([cours('A', 'comparee')], 'U')).toBeNull();
  });

  it('résume une seule raison en une ligne', () => {
    const r = nonComparees([cours('A', 'comparee'), cours('K1', 'description-coreen-seulement'), cours('K2', 'description-coreen-seulement')], 'POSTECH');
    expect(r?.resume).toBe('2 cours de POSTECH non comparés : description en coréen seulement');
    expect(r?.groupes.map((g) => [g.libelle, g.cours.map((c) => c.code)])).toEqual([
      ['Description en coréen seulement : non comparée', ['K1', 'K2']],
    ]);
  });

  it('regroupe plusieurs raisons, dans l’ordre des libellés, avec leur nombre', () => {
    const r = nonComparees(
      [
        cours('F1', 'cycles-superieurs-fermes'),
        cours('F2', 'cycles-superieurs-fermes'),
        cours('D1', 'description-absente'),
        cours('K1', 'description-coreen-seulement'),
        cours('A', 'comparee'),
      ],
      'KAIST',
    );
    expect(r?.resume).toBe(
      '4 cours de KAIST non comparés : description en coréen seulement (1), description non disponible (1), cycles supérieurs fermés aux étudiants de bac (2)',
    );
    expect(r?.groupes.map((g) => g.libelle)).toEqual([
      'Description en coréen seulement : non comparée',
      'Description non disponible',
      'Cycles supérieurs fermés aux étudiants de bac',
    ]);
  });

  it('accorde au singulier', () => {
    expect(nonComparees([cours('D1', 'description-absente')], 'SNU')?.resume).toBe('1 cours de SNU non comparé : description non disponible');
  });
});
