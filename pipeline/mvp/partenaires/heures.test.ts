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
    ['3 lectures; 2 labs', '3 séances de cours, 2 séances de laboratoire'],
    ['10 lectures + 1 exam', '10 séances de cours, 1 examen'],
    ['6 lectures + 6 practical sessions', '6 séances de cours, 6 séances de travaux pratiques'],
    ['Nb hours: 42.00', '42 h'],
    ['Number of hours: 24h', '24 h'],
    ['Total Lecture hours: 33', '33 h de cours au total'],
    ['3 lectures per week', '3 séances de cours par semaine'],
  ])('écrit « %s » en français', (publie, attendu) => expect(heuresEnFrancais(publie)).toBe(attendu));

  it.each([
    '42 h au total',
    '2 h de cours et 1 h de laboratoire par semaine',
    '37 hours total (lectures, tutorials, labs)',
    'Full-time studies: Lectures -30, Practical works -15, Lectures -30, Practical works -15',
    'Nb hours: 42.00, at least 4 Lab sessions (12 hours)',
    'Lectures/week: 0. Lab/week: 3. Tutorial/week: 1.',
  ])('laisse « %s » tel quel', (publie) => expect(heuresEnFrancais(publie)).toBe(publie));
});
