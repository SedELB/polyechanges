import { describe, expect, it } from 'vitest';
import { heuresEnFrancais } from './heures.js';

describe('heuresEnFrancais', () => {
  it.each([
    ['lecture 30 h, classes 15 h, laboratory 30 h au total', '30 h de cours, 15 h d’exercices, 30 h de laboratoire au total'],
    ['Full-time studies: Lectures -30, Practical works -15, Laboratory works – 15', '30 h de cours, 15 h d’exercices, 15 h de laboratoire au total'],
    ['lectures 2 SWS, exercises 2 SWS', '2 h de cours, 2 h d’exercices par semaine'],
    ['2 SWS of lectures, 2 SWS of exercises', '2 h de cours, 2 h d’exercices par semaine'],
    ['lectures 2 SWS, projects 20 hours', '2 h de cours par semaine, 20 h de projet'],
    ['2 lectures; 1 tutorial; 4 laboratory hours', '2 séances de cours, 1 séance de travaux dirigés, 4 h de laboratoire'],
  ])('écrit « %s » en français', (publie, attendu) => expect(heuresEnFrancais(publie)).toBe(attendu));

  it.each([
    '42 h au total',
    '2 h de cours et 1 h de laboratoire par semaine',
    '37 hours total (lectures, tutorials, labs)',
    '3 lectures; 2 labs',
    'Full-time studies: Lectures -30, Practical works -15, Lectures -30, Practical works -15',
  ])('laisse « %s » tel quel', (publie) => expect(heuresEnFrancais(publie)).toBe(publie));
});
