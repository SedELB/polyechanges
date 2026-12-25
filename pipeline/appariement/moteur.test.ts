import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Embedder } from '../criterion/embedder.js';
import { RELECTURE, TITRES_POLY_EN } from '../mvp/config.js';
import { empreintePaire, lireRelecture } from '../mvp/partenaires/relecture.js';
import type { CoursLu } from './corpus.js';
import { exemples } from './exemples.js';
import { etatNotion, etatsNotions, lireMoteur, probabiliteDe } from './moteur.js';
import { comparerNotions } from './ressemblances.js';
import { calculerSignaux, signauxDe, SIGNAUX, type HoteLu, type PolyLu } from './signaux.js';

/** Un axe par mot-clé : des cosinus connus. */
const AXES = ['graph', 'tree', 'databas', 'cook', 'statist'];
const embedder: Pick<Embedder, 'embed'> = { embed: async (textes) => textes.map((t) => AXES.map((m) => (t.toLowerCase().includes(m) ? 1 : 0))) };
const poly: PolyLu[] = [
  { sigle: 'P1', titre: 'Graph theory', notions: [{ id: 'g', fr: 'graphes', en: 'graphs' }, { id: 't', fr: 'arbres', en: 'trees' }] },
  { sigle: 'P2', titre: 'Databases', notions: [{ id: 'd', fr: 'bases', en: 'databases' }] },
];
const hote = (universite: string, id: string, titre: string, description: string, titreLu = titre): HoteLu => ({ universite, id, titre, textes: { titre: titreLu, description, plan: null } });
const hotes = [
  hote('u', 'a', 'Graph theory', 'Graphs and trees.'),
  hote('u', 'b', 'Cooking', 'Cooking recipes.'),
  hote('u', 'c', 'Databases', 'Databases and queries.'),
  hote('v', 'd', 'Graphs', 'Statistics.', '그래프'),
];
const noter = async (h = hotes) => {
  const r = await comparerNotions(poly, h.map((x) => x.textes), embedder);
  return { r, t: await calculerSignaux(poly, h, r, embedder) };
};
const signal = (v: ArrayLike<number>, s: (typeof SIGNAUX)[number]): number => v[SIGNAUX.indexOf(s)];

describe('signaux', () => {
  it('mettent le bon cours devant sur chaque signal', async () => {
    const { t } = await noter();
    const [bon, autre] = [signauxDe(t, 0, 0), signauxDe(t, 0, 1)];
    for (const s of ['notionsSens', 'notionsMots', 'sujet', 'titre', 'mots', 'margePoly', 'margeUniversite'] as const) expect(signal(bon, s), s).toBeGreaterThan(signal(autre, s));
    expect(signal(bon, 'rangPoly')).toBe(0);
  });

  it('sont tous finis, même pour un cours sans aucun mot connu ou seul dans son université', async () => {
    const { t } = await noter([...hotes, hote('w', 'vide', 'Zzz', '')]);
    expect([...t.valeurs].every(Number.isFinite)).toBe(true);
  });

  it('lisent aussi le titre anglais d’un cours dont le titre lu est en coréen', async () => {
    const { r, t } = await noter();
    const h = 3;
    expect(r.meilleurs.valeur[h]).toBe(0);
    expect(t.notionsSens[h]).toBeCloseTo(1);
  });

  it('ne dépendent pas de l’ordre des cours', async () => {
    const { t } = await noter();
    const { t: u } = await noter([...hotes].reverse());
    hotes.forEach((_, h) => signauxDe(t, 0, h).forEach((v, k) => expect(signauxDe(u, 0, hotes.length - 1 - h)[k]).toBeCloseTo(v, 5)));
  });
});

describe('moteur appris', () => {
  const moteur = lireMoteur();

  it('a des seuils dans l’ordre, et des poids finis', () => {
    const { forte, probable, possible } = moteur.seuils;
    expect(possible).toBeGreaterThan(0);
    expect(possible).toBeLessThan(probable);
    expect(probable).toBeLessThan(forte);
    expect(forte).toBeLessThan(1);
    expect(moteur.pertinence.poids.every(Number.isFinite)).toBe(true);
  });

  it('donne une probabilité entre 0 et 1, plus haute pour le bon cours', async () => {
    const { t } = await noter();
    const p = hotes.map((_, h) => probabiliteDe(moteur, t, 0, h));
    expect(p.every((v) => v > 0 && v < 1)).toBe(true);
    expect(p[0]).toBe(Math.max(...p));
  });

  it('une notion écrite mot pour mot est « écrite » ; une notion sans rapport n’est pas mentionnée', async () => {
    const { r, t } = await noter();
    expect(etatsNotions(moteur, t, r.debut[0], r.debut[1], 0)).toEqual(['ecrite', 'ecrite']);
    expect(etatsNotions(moteur, t, r.debut[0], r.debut[1], 1)).toEqual(['non-mentionnee', 'non-mentionnee']);
    // Plus de sens ou plus de mots ne fait jamais reculer une notion.
    const rang = { 'non-mentionnee': 0, evoquee: 1, ecrite: 2 };
    for (const k of [0, 0.5, 1]) {
      const etats = Array.from({ length: 21 }, (_, i) => rang[etatNotion(moteur.notions, i / 20, k)]);
      expect(etats).toEqual([...etats].sort());
    }
  });

  it('refuse un modèle appris avec d’autres signaux', () => {
    expect(() => lireMoteur('package.json')).toThrow();
  });
});

describe('exemples lus par les juges', () => {
  const publie = { id: 'a', titre: 'A', description: 'Texte lu.', plan: null, charge: { credits: null, heures: null } };
  const cours = [{ universite: 'u', id: 'a', publie }] as unknown as CoursLu[];
  const page = new Map([['P1', { description: 'Texte de Poly.' }]]);
  const paire = (reste: object = {}) => ({
    sigle: 'P1', universite: 'u', coursHote: 'a', temoin: false,
    empreinte: empreintePaire({ poly: 'Texte de Poly.', hote: publie }),
    avis: [{ jugement: 'elevee' }, { jugement: 'faible' }],
    ...reste,
  });
  const lire = (...paires: object[]) => exemples({ paires } as unknown as Parameters<typeof exemples>[0], ['P1'], cours, page);

  it('retient l’avis le plus sévère', () => {
    expect(lire(paire())).toEqual({ lus: [{ p: 0, h: 0, avis: [3, 1], gain: 1, bonne: 0, temoin: false }], perdus: 0 });
  });

  it('écarte une paire dont un texte a changé, ou dont un cours a disparu', () => {
    expect(lire(paire({ empreinte: 'autre' }), paire({ sigle: 'P9' }), paire({ coursHote: 'z' }))).toEqual({ lus: [], perdus: 3 });
  });
});

describe('données du moteur', () => {
  const lire = <T>(f: string): T => JSON.parse(readFileSync(f, 'utf8')) as T;
  type PaireDite = { sigle: string; universite: string; cours: string };

  it('la lecture à l’aveugle ne contient aucune paire déjà jugée : elle vérifie le moteur ailleurs', () => {
    const jugees = new Set(lireRelecture(RELECTURE).paires.map((x) => `${x.sigle}|${x.universite}|${x.coursHote}`));
    const { paires } = lire<{ paires: PaireDite[] }>('data/appariement/lecture-aveugle.json');
    expect(paires.filter((x) => jugees.has(`${x.sigle}|${x.universite}|${x.cours}`))).toEqual([]);
  });

  it('les candidats ne citent aucun texte de cours : seulement des codes, des titres et des nombres', () => {
    const { paires, ensembles } = lire<{ paires: object[]; ensembles: { cours: object[] }[] }>('data/appariement/candidats.json');
    expect(new Set(paires.flatMap(Object.keys))).toEqual(new Set(['sigle', 'universite', 'cours', 'titre', 'probabilite', 'premiere']));
    expect(new Set(ensembles.flatMap((e) => [...Object.keys(e), ...e.cours.flatMap(Object.keys)]))).toEqual(new Set(['sigle', 'universite', 'cours', 'notionsEcrites', 'notions', 'titre']));
  });

  it('chaque titre traduit de Poly est non vide et accompagné du titre d’origine', () => {
    const { titres } = lire<{ titres: Record<string, { fr: string; en: string }> }>(TITRES_POLY_EN);
    for (const [sigle, t] of Object.entries(titres)) expect([t.fr.trim() !== '', t.en.trim() !== ''], sigle).toEqual([true, true]);
  });
});
