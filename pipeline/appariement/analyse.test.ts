import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIVERSITES } from '../mvp/config.js';
import { categorie, confiance, dimensions, passageDe, type CoursAnalyse, type NotionAnalysee, type Paire } from './analyse.js';
import { comparerCharge, lireSystemes, type SystemeCredits } from './charge.js';
import { meilleurEnsemble } from './ensembles.js';
import type { Modele } from './modele.js';
import { SIGNAUX } from './signaux.js';

const seuils = { forte: 0.8, probable: 0.5, possible: 0.1 };
const paire = (reste: Partial<Paire> = {}): Paire => ({ probabilite: 0.9, obstacles: [], longueur: 800, avis: [], ...reste });

describe('catégorie', () => {
  it('suit la probabilité quand rien ne s’y oppose', () => {
    expect([0.9, 0.6, 0.2, 0.05].map((probabilite) => categorie(paire({ probabilite }), seuils))).toEqual(['forte', 'probable', 'partielle', 'faible']);
  });

  it('un obstacle l’emporte sur toute ressemblance, et même sur l’avis des juges', () => {
    expect(categorie(paire({ probabilite: 0.99, obstacles: ['Fermé aux étudiants de bac'], avis: [3, 3] }), seuils)).toBe('incompatible');
  });

  it('envoie à une personne ce qui oppose les juges entre eux, ou les juges au moteur', () => {
    expect(categorie(paire({ probabilite: 0.6, avis: [3, 1] }), seuils)).toBe('avis-expert');
    expect(categorie(paire({ probabilite: 0.9, avis: [0] }), seuils)).toBe('avis-expert');
    expect(categorie(paire({ probabilite: 0.02, avis: [2, 2] }), seuils)).toBe('avis-expert');
    expect(categorie(paire({ probabilite: 0.6, avis: [2, 3] }), seuils)).toBe('probable');
  });

  it('un texte trop court ne prouve pas que le cours est différent', () => {
    expect(categorie(paire({ probabilite: 0.02, longueur: 60 }), seuils)).toBe('information-insuffisante');
    expect(categorie(paire({ probabilite: 0.9, longueur: 60 }), seuils)).toBe('forte');
  });
});

describe('confiance', () => {
  it('n’est haute que si deux juges et le moteur sont d’accord', () => {
    expect(confiance(paire({ avis: [3, 2] }), seuils)).toBe('haute');
    expect(confiance(paire({ avis: [3] }), seuils)).toBe('moyenne');
    expect(confiance(paire({ avis: [3, 1] }), seuils)).toBe('basse');
    expect(confiance(paire({ avis: [0, 0] }), seuils)).toBe('basse');
    expect(confiance(paire({ probabilite: 0.02, avis: [0, 0] }), seuils)).toBe('haute');
  });

  it('ne suit pas la probabilité : un cours presque sûrement différent est aussi sûr qu’un cours presque sûrement bon', () => {
    expect([0.02, 0.3, 0.6, 0.95].map((probabilite) => confiance(paire({ probabilite }), seuils))).toEqual(['moyenne', 'basse', 'basse', 'moyenne']);
  });

  it('un texte trop court la garde basse, quoi que disent les juges', () => {
    expect(confiance(paire({ avis: [3, 3], longueur: 100 }), seuils)).toBe('basse');
  });
});

describe('charge de travail', () => {
  const poly = { credits: 3, heures: '3-1.5-4.5' };
  const hote = (credits: number | null) => ({ credits, heures: null });

  it('ECTS : la règle officielle de Poly, 2 ECTS par crédit à 15 % près', () => {
    const etat = (c: number | null) => comparerCharge(poly, hote(c), { type: 'ects' }, 13).etat;
    expect([6, 5.1, 5, 7.5, null].map(etat)).toEqual(['conforme', 'conforme', 'plus-legere', 'plus-lourde', 'inconnue']);
  });

  it('sans règle publiée : non comparable, jamais conforme', () => {
    expect(comparerCharge(poly, hote(3), { type: 'inconnu' }, 13)).toMatchObject({ etat: 'non-comparable', calcul: null, source: null });
  });

  it('heures de classe : compte les heures publiées par l’université, et dit d’où elles viennent', () => {
    const systeme: SystemeCredits = { type: 'heures', parCredit: 15, source: { url: 'https://x.test', consulteLe: '2026-12-01' } };
    const c = comparerCharge(poly, hote(3), systeme, 13);
    expect(c.calcul).toMatchObject({ actual: 45, expected: 58.5 });
    expect([c.etat, c.source?.url]).toEqual(['plus-legere', 'https://x.test']);
    expect(comparerCharge({ credits: 3, heures: null }, hote(3), systeme, 13).etat).toBe('inconnue');
  });

  it('ne prend que des systèmes sourcés : Corée par université, ECTS par pays, le reste inconnu', () => {
    const systeme = lireSystemes(JSON.parse(readFileSync(UNIVERSITES, 'utf8')));
    expect(systeme('korea-kr')).toMatchObject({ type: 'heures', parCredit: 15, source: { url: expect.stringMatching(/^https?:/) } });
    expect(systeme('kungliga-tekniska-hogskolan-kth-se').type).toBe('ects');
    expect(systeme('kaist-kr').type).toBe('inconnu');
    expect(systeme('nycu-tw').type).toBe('inconnu');
  });
});

describe('phrases citées', () => {
  it('cite le passage mot pour mot, et montre l’endroit où la notion est écrite', () => {
    const long = `${'Autre chose à dire ici. '.repeat(20)}Then relational databases are designed.${' Suite du texte.'.repeat(20)}`;
    const cite = passageDe('relational database', ['Cooking recipes', long], [0.3, 0.3]);
    expect(cite).toMatch(/^….*relational databases.*…$/s);
    expect(long).toContain(cite.slice(1, -1));
  });

  it('préfère les mots de la notion à une ressemblance un peu plus forte', () => {
    expect(passageDe('sorting', ['Search trees', 'Sorting algorithms'], [0.6, 0.5])).toBe('Sorting algorithms');
  });
});

describe('dimensions', () => {
  const modele: Modele = { signaux: [...SIGNAUX], moyennes: SIGNAUX.map(() => 0), ecarts: SIGNAUX.map(() => 1), poids: SIGNAUX.map(() => 1), biais: 0 };
  const notions: NotionAnalysee[] = [
    { id: 'a', fr: 'a', etat: 'ecrite', passage: 'A' },
    { id: 'b', fr: 'b', etat: 'evoquee', passage: 'B' },
    { id: 'c', fr: 'c', etat: 'non-mentionnee', passage: null },
    { id: 'd', fr: 'd', etat: 'non-mentionnee', passage: null },
  ];
  const cours: CoursAnalyse = { description: 'Graphs. Weekly labs in C.', plan: null, charge: { credits: null, heures: null }, niveau: null, langues: undefined };
  const lire = (c: CoursAnalyse = cours) => new Map(dimensions(modele, SIGNAUX.map(() => 1), notions, c, comparerCharge({ credits: 3, heures: null }, c.charge, { type: 'ects' }, 13)).map((d) => [d.id, d]));

  it('ce qui n’est pas publié est dit manquant, jamais favorable', () => {
    const d = lire();
    for (const id of ['charge', 'niveau', 'langue', 'prealables'] as const) expect(d.get(id)?.etat, id).toBe('non-publie');
  });

  it('ce qui se vérifie à part ne change pas la probabilité ; le reste en redonne toute la note', () => {
    const d = [...lire().values()];
    expect(d.filter((x) => x.contribution === null).map((x) => x.id)).toEqual(['charge', 'niveau', 'langue', 'prealables', 'pratique']);
    expect(d.reduce((n, x) => n + (x.contribution ?? 0), 0)).toBeCloseTo(SIGNAUX.length);
  });

  it('une charge trop légère reste défavorable, même quand tout le contenu correspond', () => {
    const d = lire({ ...cours, charge: { credits: 3, heures: null } });
    expect([d.get('notions')?.etat, d.get('charge')?.etat]).toEqual(['favorable', 'defavorable']);
    expect(d.get('charge')?.preuves[0]).toContain('3 ECTS pour 6 attendus');
  });

  it('chaque dimension a une preuve et une méthode ; une notion évoquée compte à moitié', () => {
    for (const d of lire().values()) expect([d.preuves.length > 0, d.methode.length > 0], d.id).toEqual([true, true]);
    expect(lire().get('notions')?.note).toBe(0.375);
    expect(lire().get('pratique')?.preuves).toEqual(['Weekly labs in C.']);
  });
});

describe('ensembles de deux cours', () => {
  const c = (h: number, ...notions: number[]) => ({ h, notions: new Set(notions) });

  it('trouve deux cours qui se complètent', () => {
    expect(meilleurEnsemble([c(1, 0, 1), c(2, 2, 3), c(3, 0, 2)], 4)).toEqual({ cours: [1, 2], notions: [0, 1, 2, 3] });
  });

  it('ne propose rien si un cours suffit seul, ou si l’un des deux n’apporte presque rien', () => {
    expect(meilleurEnsemble([c(1, 0, 1, 2, 3), c(2, 4, 5)], 4)).toBeNull();
    expect(meilleurEnsemble([c(1, 0, 1, 2), c(2, 2, 3)], 4)).toBeNull();
    expect(meilleurEnsemble([c(1, 0, 1)], 2)).toBeNull();
    expect(meilleurEnsemble([], 2)).toBeNull();
  });
});
