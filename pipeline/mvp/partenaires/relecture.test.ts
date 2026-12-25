import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FICHIERS, placeDe, type CoursPolyResume, type FichierCoursHotes } from '../../../shared/mvp/index.js';
import { DOSSIER_SORTIE, RELECTURE, UNIVERSITES_RETENUES } from '../config.js';
import { lirePubliees } from './publiees.js';
import { ajouterRelectures, avisRetenu, empreintePaire, lireRelecture, type FichierRelecture, type PaireRelue } from './relecture.js';

const textes = { poly: 'a', hote: { titre: 't', description: 'd', plan: null } };
const paire = (over: Partial<PaireRelue> = {}): PaireRelue => ({
  universite: 'u', sigle: 'EXM1000', coursHote: 'H1', empreinte: empreintePaire(textes), temoin: false,
  avis: [{ jugement: 'moyenne', raison: 'Raison.' }], ...over,
});
const fichier = (p: PaireRelue): FichierRelecture => ({ methode: 'm', relueLe: '2000-01-01', paires: [p] });
const c = {
  sigle: 'EXM1000', coursHote: 'H1', pourcentage: 80, notionsCouvertes: [], notionsManquantes: [],
  poly: { credits: 3, heures: null }, hote: { credits: 3, heures: null },
};

describe('relecture', () => {
  it('deux avis : le plus sévère est retenu', () => {
    const avis = [{ jugement: 'elevee' as const, raison: 'A' }, { jugement: 'faible' as const, raison: 'B' }];
    expect(avisRetenu(paire({ avis }))).toEqual({ jugement: 'faible', raison: 'B' });
  });

  it('ajoute la relecture à la paire', () => {
    const [r] = ajouterRelectures('u', [c], fichier(paire()), () => empreintePaire(textes));
    expect(r.relecture).toEqual({ jugement: 'moyenne', raison: 'Raison.', relueLe: '2000-01-01' });
  });

  it('une description changée, ou une paire absente, reste non relue', () => {
    const autre = empreintePaire({ ...textes, poly: 'b' });
    expect(ajouterRelectures('u', [c], fichier(paire()), () => autre)[0].relecture).toBeNull();
    expect(ajouterRelectures('v', [c], fichier(paire()), () => empreintePaire(textes))[0].relecture).toBeNull();
  });

  it('aucune paire publiée n’est restée sans relecture, et chaque équivalence proposée a deux avis', () => {
    const avis = new Map(lireRelecture(RELECTURE).paires.map((p) => [`${p.universite}|${p.sigle}|${p.coursHote}`, p.avis.length]));
    for (const u of UNIVERSITES_RETENUES) {
      const { correspondances } = lirePubliees(u);
      // Les paires lues dans les titres ont leur propre fichier, et ne dépassent jamais « faible ».
      expect(correspondances.filter((x) => x.titreSeul && placeDe(x) === 'equivalente'), u).toEqual([]);
      const insuffisantes = correspondances.filter((x) => !x.titreSeul).filter(
        (x) => (avis.get(`${u}|${x.sigle}|${x.coursHote}`) ?? 0) < (placeDe(x) === 'equivalente' ? 2 : 1) || x.relecture === null,
      );
      expect(insuffisantes.map((x) => `${x.sigle} ${x.coursHote}`), u).toEqual([]);
    }
  });

  it('aucun avis favorable ne s’est perdu parce que la description a changé après la lecture', () => {
    const lire = <T>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;
    const compares = new Set(lire<CoursPolyResume[]>(FICHIERS.equivalences()).filter((c) => c.raison === null).map((c) => c.sigle));
    const favorables = lireRelecture(RELECTURE).paires.filter((p) => compares.has(p.sigle) && avisRetenu(p).jugement !== 'pas-equivalent');
    for (const u of UNIVERSITES_RETENUES) {
      const comparables = new Set(lire<FichierCoursHotes>(FICHIERS.coursHotes(u)).cours.filter((c) => c.comparaison === 'comparee').map((c) => c.id));
      const publiees = new Set(lirePubliees(u).correspondances.map((p) => `${p.sigle} ${p.coursHote}`));
      const perdues = favorables.filter((p) => p.universite === u && comparables.has(p.coursHote)).map((p) => `${p.sigle} ${p.coursHote}`);
      expect(perdues.filter((p) => !publiees.has(p)), u).toEqual([]);
    }
  });

  it('le fichier du dépôt se lit, et les juges ne trouvent d’équivalence à aucun témoin', () => {
    const f = lireRelecture(RELECTURE);
    const temoins = f.paires.filter((p) => p.temoin);
    expect(temoins.length).toBeGreaterThan(0);
    // Tirés au hasard, donc parfois un peu parents : six sont jugés faibles, donc jamais proposés (statistique et INF8245AE,
    // réseaux de neurones et INF8215, sécurité réseau et INF8102, par exemple).
    const parents = temoins.filter((p) => avisRetenu(p).jugement !== 'pas-equivalent');
    expect(parents.map((p) => [p.sigle, p.coursHote, avisRetenu(p).jugement]).sort()).toEqual([
      ['IND8211', '4PUIARTW', 'faible'],
      ['INF1600', 'CS.20300', 'faible'],
      ['INF8102', 'CS 6008', 'faible'],
      ['INF8215', 'CS-503', 'faible'],
      ['INF8245AE', 'MOD-IFIA1-S2-Stat', 'faible'],
      ['MTH8302', 'L3X4ZJZQ', 'faible'],
    ]);
    // Une raison ne nomme jamais une adresse courriel et ne cite pas de %.
    expect(f.paires.flatMap((p) => p.avis).some((a) => /@|\d\s?%/.test(a.raison))).toBe(false);
  });
});
