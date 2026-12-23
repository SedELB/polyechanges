import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { estPubliee } from '../../../shared/mvp/index.js';
import type { Embedder } from '../../criterion/embedder.js';
import { CRITERE, CYCLES_SUP_FERMES, UNIVERSITES, UNIVERSITES_RETENUES } from '../config.js';
import {
  avecMemoire,
  calculerCorrespondances,
  coursComparables,
  fermeturesCyclesSup,
  repartition,
} from './correspondances.js';
import type { CollecteHotes } from './coursHotes.js';
import { lirePubliees } from './publiees.js';

describe('cours de cycles supérieurs fermés au bac', () => {
  it('cite la phrase MoveOn de KAIST et de Korea University, avec sa source', () => {
    const f = fermeturesCyclesSup(JSON.parse(readFileSync(UNIVERSITES, 'utf8')), CYCLES_SUP_FERMES);
    expect(f.map((x) => x.universite)).toEqual(['kaist-kr', 'korea-kr']);
    expect(f[0].source.url).toBe('https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php');
  });

  it('refuse si la phrase a disparu de la fiche', () => {
    const json = [{ id: 'kaist-kr', exchange: { comments: 'Autre texte' }, provenance: { 'exchange.comments': { url: 'https://x.test', retrievedAt: '2026-11-25' } } }];
    expect(() => fermeturesCyclesSup(json, { 'kaist-kr': 'Students are not allowed' })).toThrow(/introuvable/);
  });
});

const collecte: CollecteHotes = {
  universite: 'x-kr',
  cours: [
    { code: 'A1', titre: 'Graphs', credits: 3, heures: null, niveau: 'premier-cycle', source: { url: 'https://x.test/l', consulteLe: '2026-11-10' }, description: { texte: 'Graph theory and trees. Cooking recipes.', plan: null, langue: 'en', source: { url: 'https://x.test/a1', consulteLe: '2026-12-15', sha256: null } } },
    { code: 'G1', titre: 'Graphs II', credits: 3, heures: null, niveau: 'cycles-superieurs', source: { url: 'https://x.test/l', consulteLe: '2026-11-10' }, description: { texte: 'Graph theory and trees, advanced.', plan: null, langue: 'en', source: { url: 'https://x.test/g1', consulteLe: '2026-12-15', sha256: null } } },
    { code: 'N1', titre: 'No text', credits: 3, heures: null, niveau: 'premier-cycle', source: { url: 'https://x.test/l', consulteLe: '2026-11-10' }, description: null },
  ],
};

describe('cours comparés', () => {
  it('exclut les cours sans description, et ceux de cycles supérieurs là où ils sont fermés', () => {
    const fermes = coursComparables(collecte, true);
    expect(fermes.cours.map((c) => c.id)).toEqual(['A1']);
    expect(fermes).toMatchObject({ sansDescription: 1, cyclesSuperieursExclus: 1 });
    expect(coursComparables(collecte, false).cours.map((c) => c.id)).toEqual(['A1', 'G1']);
  });
});

/** Embedder de test : un axe par mot-clé, pour des cosinus connus. */
const MOTS = ['graph', 'tree', 'automat', 'cook'];
const embedder: Embedder = {
  key: 'test',
  embed: async (textes) => textes.map((t) => MOTS.map((m) => (t.toLowerCase().includes(m) ? 1 : 0))),
};

describe('calcul des correspondances (méthode M)', () => {
  it('ne calcule un vecteur qu’une fois, même d’une université à l’autre', async () => {
    const demandes: string[][] = [];
    const memoire = avecMemoire({ key: 'test', embed: (textes, genre) => (demandes.push(textes), embedder.embed(textes, genre)) });
    const premiers = await memoire.embed(['graph', 'tree', 'graph'], 'notion');
    expect(await memoire.embed(['tree', 'graph', 'cook'], 'notion')).toEqual([premiers[1], premiers[0], [0, 0, 0, 1]]);
    expect(demandes).toEqual([['graph', 'tree'], ['cook']]);
  });

  it('% = notions couvertes ÷ notions du cours de Poly, pour toutes les paires', async () => {
    const poly = [
      { sigle: 'LOG1810', notions: [{ id: 'graphs', fr: 'graphes', en: 'graph theory' }, { id: 'trees', fr: 'arbres', en: 'trees' }, { id: 'automata', fr: 'automates', en: 'finite automata' }, { id: 'x', fr: 'x', en: 'automata x' }], charge: { credits: 3, heures: '3-3-3' } },
      { sigle: 'SSH1', notions: [{ id: 'a', fr: 'a', en: 'automata a' }, { id: 'b', fr: 'b', en: 'automata b' }, { id: 'c', fr: 'c', en: 'automata c' }, { id: 'd', fr: 'd', en: 'graph d' }, { id: 'e', fr: 'e', en: 'automata e' }], charge: { credits: 3, heures: null } },
    ];
    const r = await calculerCorrespondances(poly, coursComparables(collecte, true).cours, embedder, 0.55);
    expect(r.map((c) => [c.sigle, c.pourcentage])).toEqual([['LOG1810', 50], ['SSH1', 20]]);
    expect(r[0]).toMatchObject({ sigle: 'LOG1810', coursHote: 'A1', pourcentage: 50, hote: { credits: 3, heures: null } });
    expect(r[0].notionsCouvertes.map((n) => n.libelle)).toEqual(['graphes', 'arbres']);
    expect(r[0].notionsManquantes.map((n) => n.id)).toEqual(['automata', 'x']);
    expect(repartition(r)).toMatchObject({ '0-25': 1, '25-30': 0, '50-60': 1 });
  });
});

describe('correspondances exportées (web/public/data/correspondances et correspondances-choix)', () => {
  const dossier = 'web/public/data';
  const lire = (chemin: string) => JSON.parse(readFileSync(`${dossier}/${chemin}`, 'utf8'));

  it('ne garde que des paires publiables vers des cours décrits, sauf celles des titres, et aucun cours de cycles supérieurs fermé', () => {
    for (const u of UNIVERSITES_RETENUES) {
      const f = lirePubliees(u);
      const cours = new Map((lire(`cours-hotes/${u}.json`).cours as { id: string; lienDescription: string | null; niveau: string; comparaison: string }[]).map((c) => [c.id, c]));
      expect(f.critere).toBe(CRITERE);
      for (const c of f.correspondances) {
        const h = cours.get(c.coursHote);
        expect(estPubliee(c), `${u} ${c.sigle} ${c.coursHote}`).toBe(true);
        if (c.titreSeul) {
          expect([c.pourcentage, c.notionsCouvertes, c.notionsManquantes], `${u} ${c.sigle} ${c.coursHote}`).toEqual([0, [], []]);
          expect(c.relecture?.jugement).toMatch(/^(faible|pas-equivalent)$/);
          continue;
        }
        expect(h?.comparaison, `${u} ${c.coursHote}`).toBe('comparee');
        expect(h?.lienDescription, `${u} ${c.coursHote}`).not.toBeNull();
        expect(c.pourcentage).toBeCloseTo((c.notionsCouvertes.length / (c.notionsCouvertes.length + c.notionsManquantes.length)) * 100, 6);
        if (u === 'kaist-kr' || u === 'korea-kr') expect(h?.niveau).toBe('premier-cycle');
      }
    }
  });
});
