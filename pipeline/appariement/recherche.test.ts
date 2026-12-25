import { describe, expect, it } from 'vitest';
import { indexer, noterMots, rarete } from './bm25.js';
import { mots, racine } from './mots.js';

describe('mots d’un texte de catalogue', () => {
  it('retire les mots vides et les accents, et ramène les formes d’un mot à une seule', () => {
    expect(mots('This course introduces the Fourier transforms.')).toEqual(mots('Fourier transform'));
    expect(mots('Équations')).toEqual(mots('equation'));
    for (const [a, b] of [['databases', 'database'], ['queries', 'query'], ['programming', 'programs'], ['optimisation', 'optimization'], ['modelling', 'modeling']]) {
      expect(racine(a), a).toBe(racine(b));
    }
  });

  it('garde « C++ » et « C# » distincts, et ne coupe pas « class » ou « analysis »', () => {
    expect(mots('Programs in C++ and C#')).toEqual([racine('programs'), 'c++', 'c#']);
    expect(racine('analysis')).toBe('analysis');
    expect(racine('process')).toBe('process');
  });

  it('écrit les sigles au long', () => {
    expect(mots('OS')).toEqual(mots('operating systems'));
    expect(mots('NLP and ML')).toEqual(mots('natural language processing, machine learning'));
  });

  it('ne plante pas sur un mot qui porte le nom d’une propriété d’objet', () => {
    expect(mots('constructor toString')).toHaveLength(2);
  });
});

describe('recherche BM25', () => {
  const index = indexer([mots('graph theory and trees'), mots('graph databases'), mots('cooking recipes'), []]);

  it('met devant le cours qui a le plus de mots cherchés, et laisse à 0 celui qui n’en a aucun', () => {
    const notes = noterMots(index, mots('graph trees'));
    expect(notes[0]).toBeGreaterThan(notes[1]);
    expect(notes[1]).toBeGreaterThan(0);
    expect([notes[2], notes[3]]).toEqual([0, 0]);
  });

  it('compte plus un mot rare qu’un mot courant, et reste entre 0 et 1', () => {
    expect(rarete(index, 'tree')).toBeGreaterThan(rarete(index, 'graph'));
    expect(rarete(index, 'absent')).toBeGreaterThan(rarete(index, 'tree'));
    const beaucoup = indexer([Array<string>(500).fill('graph'), ['tree']]);
    const note = noterMots(beaucoup, ['graph'])[0];
    expect(note).toBeGreaterThan(0.5);
    expect(note).toBeLessThanOrEqual(1);
  });

  it('un mot cherché que personne n’a baisse la note', () => {
    expect(noterMots(index, ['tree', 'absent'])[0]).toBeLessThan(noterMots(index, ['tree'])[0]);
  });

  it('une recherche vide ou un catalogue vide ne donne rien, sans diviser par zéro', () => {
    expect([...noterMots(index, [])]).toEqual([0, 0, 0, 0]);
    expect([...noterMots(indexer([]), ['graph'])]).toEqual([]);
  });
});
