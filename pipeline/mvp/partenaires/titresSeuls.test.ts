import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { abreger, developper, type Correspondance, type JugementRelecture } from '../../../shared/mvp/index.js';
import { lireCatalogue } from '../../catalogue/titres.js';
import { DOSSIER_COLLECTE_HOTES, LISTES_DE_SESSION, TITRES_SEMBLABLES, UNIVERSITES_RETENUES } from '../config.js';
import { ajouterCatalogue } from './ajoutCatalogue.js';
import { lireCollecte } from './coursHotes.js';
import { lireTitresSemblables, pairesDeTitres, pairesReprises, type TitresSemblables } from './titresSeuls.js';

const charge = { credits: 3, heures: null };
const lus: TitresSemblables = {
  methode: 'Exemple.',
  relueLe: '2000-01-01',
  sansDescription: { EXM2: 'EXM1' },
  paires: { x: { H1: { titre: 'Computer Networks', sigles: ['EXM1', 'ABSENT'] }, H2: { titre: 'Ancien titre', sigles: ['EXM1'] } } },
};
const poly = new Map([['EXM1', charge], ['EXM2', charge]]);
const hote = (code: string, titre: string, decrit = false) => ({ code, titre, charge, decrit });
const paire = (coursHote: string, jugement: JugementRelecture, plus: Partial<Correspondance> = {}): Correspondance => ({
  sigle: 'EXM1', coursHote, pourcentage: 50, notionsCouvertes: [], notionsManquantes: [], poly: charge, hote: charge,
  relecture: { jugement, raison: 'Raison d’exemple.', relueLe: '2000-01-01' }, ...plus,
});

describe('cours comparés par leur titre seulement', () => {
  it('ne donne qu’un avis faible, sans notion, et le dit', () => {
    const [c, ...reste] = pairesDeTitres('x', [hote('H1', 'Computer Networks'), hote('H2', 'Nouveau titre')], poly, lus);
    expect(reste).toEqual([]);
    expect(c).toMatchObject({ sigle: 'EXM1', coursHote: 'H1', pourcentage: 0, notionsManquantes: [], titreSeul: true, relecture: { jugement: 'faible' } });
    expect(c.relecture?.raison).toBe('Comparé avec le titre seulement : la description de ce cours n’est pas disponible.');
    expect(pairesDeTitres('autre', [hote('H1', 'Computer Networks')], poly, lus)).toEqual([]);
  });

  it('un cours de Poly sans description reprend les équivalents du cours de même titre, en faible', () => {
    const r = pairesReprises([paire('A', 'faible'), paire('B', 'moyenne'), paire('C', 'elevee')], poly, lus);
    expect(r.map((c) => [c.sigle, c.coursHote, c.relecture?.jugement, c.titreSeul])).toEqual([['EXM2', 'C', 'faible', true], ['EXM2', 'B', 'faible', true]]);
  });

  it('à défaut, il reprend le meilleur cours faible, puis le plus proche sans le dire équivalent', () => {
    expect(pairesReprises([paire('A', 'faible', { pourcentage: 10 }), paire('B', 'faible')], poly, lus).map((c) => c.coursHote)).toEqual(['B']);
    const [proche] = pairesReprises([paire('A', 'pas-equivalent'), paire('B', 'pas-equivalent', { plusProche: true })], poly, lus);
    expect(proche).toMatchObject({ coursHote: 'B', plusProche: true, relecture: { jugement: 'pas-equivalent' } });
  });

  it('se lit sans % après la forme abrégée', () => {
    const correspondances = pairesDeTitres('x', [hote('H1', 'Computer Networks')], poly, lus);
    const f = { universite: 'x', critere: 'v2', calculeLe: '2000-01-01', correspondances };
    expect(developper(abreger(f, () => [{ id: 'a', libelle: 'a' }]))).toEqual(f);
    expect(developper(abreger(f, () => []))).toEqual(f);
  });

  it('chaque titre lu est encore celui que l’université publie', () => {
    const { paires } = lireTitresSemblables(TITRES_SEMBLABLES);
    const perdus = Object.entries(paires).flatMap(([u, cours]) => {
      expect(UNIVERSITES_RETENUES).toContain(u);
      const collecte = ajouterCatalogue(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)), lireCatalogue(u), LISTES_DE_SESSION.has(u));
      const titres = new Map(collecte.cours.map((c) => [c.code, c.titre]));
      return Object.entries(cours).filter(([code, p]) => titres.get(code) !== p.titre).map(([code]) => `${u} ${code}`);
    });
    expect(perdus).toEqual([]);
  });
});
