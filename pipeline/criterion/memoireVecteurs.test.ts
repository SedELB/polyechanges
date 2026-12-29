import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Embedder } from './embedder.js';
import { avecDisque, fichierVecteurs } from './memoireVecteurs.js';

const vecteur = (t: string, genre: string): number[] => [t.length, genre.length, 0.1].map(Math.fround);
let demandes: string[][];
const modele = (key = 'modele'): Embedder => ({ key, embed: async (textes, genre) => (demandes.push([...textes]), textes.map((t) => vecteur(t, genre))) });

describe('vecteurs gardés sur le disque', () => {
  let dossier: string;
  beforeEach(() => {
    dossier = mkdtempSync(join(tmpdir(), 'vecteurs-'));
    demandes = [];
  });
  afterEach(() => rmSync(dossier, { recursive: true, force: true }));

  it('redonne exactement les mêmes nombres à la commande suivante, sans rappeler le modèle', async () => {
    const premiers = await avecDisque(modele(), dossier).embed(['un', 'deux', 'un'], 'passage');
    const seconde = avecDisque(modele(), dossier);
    expect(await seconde.embed(['un', 'deux', 'un'], 'passage')).toEqual(premiers);
    expect(premiers[0]).toEqual(vecteur('un', 'passage'));
    expect(demandes).toEqual([['un', 'deux']]);
  });

  it('distingue une notion d’un passage, et un modèle d’un autre', async () => {
    await avecDisque(modele(), dossier).embed(['un'], 'passage');
    expect(await avecDisque(modele(), dossier).embed(['un'], 'notion')).toEqual([vecteur('un', 'notion')]);
    await avecDisque(modele('autre'), dossier).embed(['un'], 'passage');
    expect(demandes).toHaveLength(3);
  });

  it('retire un vecteur coupé par un arrêt, et garde les autres', async () => {
    await avecDisque(modele(), dossier).embed(['un'], 'passage');
    const fichier = fichierVecteurs(dossier, 'modele');
    const entier = readFileSync(fichier).length;
    appendFileSync(fichier, Buffer.alloc(20));
    const reprise = avecDisque(modele(), dossier);
    expect(readFileSync(fichier)).toHaveLength(entier);
    await reprise.embed(['un', 'deux'], 'passage');
    expect(demandes).toEqual([['un'], ['deux']]);
  });

  it('reprend un long calcul où il s’est arrêté', async () => {
    const textes = Array.from({ length: 1500 }, (_, i) => `texte ${i}`);
    const coupe: Embedder = { key: 'modele', embed: async (l, genre) => (l.length < 1000 ? Promise.reject(new Error('coupé')) : l.map((t) => vecteur(t, genre))) };
    await expect(avecDisque(coupe, dossier).embed(textes, 'passage')).rejects.toThrow('coupé');
    expect(await avecDisque(modele(), dossier).embed(textes, 'passage')).toEqual(textes.map((t) => vecteur(t, 'passage')));
    expect(demandes).toEqual([textes.slice(1000)]);
  });

  it('refuse un vecteur qu’il ne pourrait pas relire tel quel', async () => {
    const precis: Embedder = { key: 'p', embed: async () => [[0.1]] };
    await expect(avecDisque(precis, dossier).embed(['un'], 'notion')).rejects.toThrow(/tel quel/);
  });
});
