import { describe, expect, it } from 'vitest';
import type { HostCourseOut, MatchOut, SiteData } from '../../../../shared/siteData';
import { fixtureData } from '../../test/fixtures';
import { rankUniversities } from '../rank';
import { buildCoverage, coverageSummary, type Coverage, type CoverageCell } from './coverage';

const ALL = { term: 'tous', cycle: 'tous' } as const;
const FALL = { term: 'automne', cycle: 'tous' } as const;
const SPRING = { term: 'hiver', cycle: 'tous' } as const;

const cell = (coverage: Coverage, sigle: string, universityId: string): CoverageCell => coverage.cells[sigle]![universityId]!;
const codes = (c: CoverageCell) => c.candidates.map((x) => x.course.code);
const allCells = (coverage: Coverage) => coverage.rows.flatMap((r) => coverage.columns.map((c) => cell(coverage, r.sigle, c.university.id)));
const host = (id: number): HostCourseOut => fixtureData.hostCourses.find((c) => c.id === id)!;
const baseMatch = (polySigle: string, hostCourseId: number): MatchOut =>
  fixtureData.matches.find((m) => m.polySigle === polySigle && m.hostCourseId === hostCourseId)!;

describe('buildCoverage : lignes et colonnes', () => {
  const coverage = buildCoverage(fixtureData, FALL);

  it('une ligne par cours comparé qui a une grille de notions, triée par sigle', () => {
    expect(coverage.rows.map((r) => r.sigle)).toEqual(['INF3405', 'INF3710', 'LOG3430']);
  });

  it('une colonne par université, par pays puis par nom, avec l’état du catalogue', () => {
    expect(coverage.columns.map((c) => [c.university.id, c.status])).toEqual([
      ['tohoku-jp', 'ok'],
      ['ncku-tw', 'catalogue_non_public'],
      ['ntu-tw', 'ok'],
      ['nycu-tw', 'ok'],
    ]);
  });

  it('signale un catalogue non lu cette année', () => {
    const data: SiteData = { ...fixtureData, meta: { ...fixtureData.meta, unreadCatalogs: ['nycu-tw'] } };
    const status = Object.fromEntries(buildCoverage(data, FALL).columns.map((c) => [c.university.id, c.status]));
    expect(status).toEqual({ 'tohoku-jp': 'ok', 'ncku-tw': 'catalogue_non_public', 'ntu-tw': 'ok', 'nycu-tw': 'catalogue_non_lu' });
  });

  it('laisse hors de la matrice un catalogue non lu sans aucun cours publié', () => {
    const data: SiteData = {
      ...fixtureData,
      meta: { ...fixtureData.meta, unreadCatalogs: ['nycu-tw'] },
      hostCourses: fixtureData.hostCourses.filter((c) => c.universityId !== 'nycu-tw'),
    };
    for (const opts of [FALL, SPRING, ALL]) {
      expect(buildCoverage(data, opts).columns.map((c) => c.university.id)).toEqual(['tohoku-jp', 'ncku-tw', 'ntu-tw']);
    }
  });

  it('chaque case existe, une case sans candidat est vide', () => {
    expect(Object.keys(coverage.cells)).toEqual(['INF3405', 'INF3710', 'LOG3430']);
    for (const sigle of Object.keys(coverage.cells)) {
      expect(Object.keys(coverage.cells[sigle]!)).toEqual(['tohoku-jp', 'ncku-tw', 'ntu-tw', 'nycu-tw']);
    }
    expect(cell(coverage, 'INF3710', 'tohoku-jp')).toEqual({ best: null, candidates: [], counts: { elevee: 0, moyenne: 0, faible: 0 } });
    expect(cell(coverage, 'LOG3430', 'ncku-tw').best).toBeNull();
  });
});

describe('buildCoverage : trimestre', () => {
  it('en automne : cours d’automne et cours sans trimestre publié', () => {
    const coverage = buildCoverage(fixtureData, FALL);
    expect(codes(cell(coverage, 'INF3710', 'ntu-tw'))).toEqual(['CSIE3010']);
    expect(codes(cell(coverage, 'INF3710', 'nycu-tw'))).toEqual(['DB101']);
    expect(codes(cell(coverage, 'INF3405', 'ntu-tw'))).toEqual(['CSIE3060', 'CSIE3050']);
    const log = cell(coverage, 'LOG3430', 'ntu-tw');
    expect(log.candidates.map((c) => [c.course.code, c.termUnknown])).toEqual([
      ['CSIE3020', false],
      ['CSIE3030', true],
    ]);
  });

  it('en hiver : le cours de printemps remplace celui d’automne', () => {
    const coverage = buildCoverage(fixtureData, SPRING);
    expect(codes(cell(coverage, 'INF3710', 'ntu-tw'))).toEqual(['CSIE3040']);
    expect(cell(coverage, 'INF3710', 'nycu-tw').best).toBeNull();
    expect(cell(coverage, 'INF3405', 'ntu-tw').best).toBeNull();
    const log = cell(coverage, 'LOG3430', 'ntu-tw');
    expect(log.best?.course.code).toBe('CSIE3030');
    expect(log.best?.termUnknown).toBe(true);
  });

  it('`tous` garde chaque correspondance une seule fois', () => {
    const coverage = buildCoverage(fixtureData, ALL);
    expect(codes(cell(coverage, 'INF3710', 'ntu-tw'))).toEqual(['CSIE3010', 'CSIE3040']);
    const matches = allCells(coverage).flatMap((c) => c.candidates.map((x) => x.match));
    expect(matches).toHaveLength(fixtureData.matches.length);
    expect(fixtureData.matches.every((m) => matches.filter((x) => x === m).length === 1)).toBe(true);
  });
});

describe('buildCoverage : cycle', () => {
  it('cycles supérieurs seulement', () => {
    const coverage = buildCoverage(fixtureData, { term: 'tous', cycle: 'grad' });
    expect(allCells(coverage).flatMap(codes)).toEqual(['CSIE3020']);
  });

  it('1er cycle seulement', () => {
    const coverage = buildCoverage(fixtureData, { term: 'automne', cycle: 'undergrad' });
    expect(codes(cell(coverage, 'LOG3430', 'ntu-tw'))).toEqual(['CSIE3030']);
    expect(allCells(coverage).flatMap(codes)).not.toContain('CSIE3020');
  });
});

describe('buildCoverage : candidats', () => {
  it('ordonne par niveau, puis contenu couvert, puis code, et compte les niveaux', () => {
    const extras = [
      { ...host(1), id: 90, code: 'ZZZ1' },
      { ...host(1), id: 91, code: 'AAA1' },
      { ...host(1), id: 92, code: 'AAA0' },
    ];
    const m = baseMatch('INF3710', 1);
    const data: SiteData = {
      ...fixtureData,
      hostCourses: [...fixtureData.hostCourses, ...extras],
      matches: [
        ...fixtureData.matches,
        { ...m, hostCourseId: 90 },
        { ...m, hostCourseId: 91, contentScore: 0.75 },
        { ...m, hostCourseId: 92, level: 'moyenne' },
      ],
    };
    const c = cell(buildCoverage(data, FALL), 'INF3710', 'ntu-tw');
    expect(codes(c)).toEqual(['CSIE3010', 'ZZZ1', 'AAA1', 'AAA0']);
    expect(c.best).toBe(c.candidates[0]);
    expect(c.counts).toEqual({ elevee: 3, moyenne: 1, faible: 0 });
  });

  it('garde tous les candidats, sans attribuer un cours d’accueil à un seul cours de Poly', () => {
    const data: SiteData = { ...fixtureData, matches: [...fixtureData.matches, { ...baseMatch('INF3710', 1), polySigle: 'LOG3430' }] };
    const coverage = buildCoverage(data, FALL);
    expect(cell(coverage, 'INF3710', 'ntu-tw').best?.course.code).toBe('CSIE3010');
    expect(codes(cell(coverage, 'LOG3430', 'ntu-tw'))).toEqual(['CSIE3010', 'CSIE3020', 'CSIE3030']);

    // Le classement, lui, ne donne CSIE3010 qu'à une seule paire.
    const ntu = rankUniversities({ data, countryCode: 'TW', term: 'automne', selectedSigles: ['INF3710', 'LOG3430'] }).find(
      (u) => u.university.id === 'ntu-tw',
    )!;
    expect(ntu.pairs.map((p) => p.best?.course.code)).toEqual(['CSIE3010', 'CSIE3020']);
  });

  it('les candidats sont ceux des données, avec leurs objets', () => {
    const best = cell(buildCoverage(fixtureData, FALL), 'INF3710', 'nycu-tw').best!;
    expect(best.match).toBe(baseMatch('INF3710', 7));
    expect(best.course).toBe(host(7));
    expect(best.termUnknown).toBe(false);
  });
});

describe('coverageSummary', () => {
  it('compte par université les cours couverts et le niveau de leur meilleur candidat', () => {
    const summary = coverageSummary(buildCoverage(fixtureData, FALL));
    expect(summary.byUniversity).toEqual({
      'tohoku-jp': { coveredSigles: 0, best: { elevee: 0, moyenne: 0, faible: 0 } },
      'ncku-tw': { coveredSigles: 0, best: { elevee: 0, moyenne: 0, faible: 0 } },
      'ntu-tw': { coveredSigles: 3, best: { elevee: 1, moyenne: 2, faible: 0 } },
      'nycu-tw': { coveredSigles: 1, best: { elevee: 1, moyenne: 0, faible: 0 } },
    });
  });

  it('compte par cours de Poly les universités qui le couvrent', () => {
    expect(coverageSummary(buildCoverage(fixtureData, FALL)).bySigle).toEqual({
      INF3405: { universitiesCovered: 1 },
      INF3710: { universitiesCovered: 2 },
      LOG3430: { universitiesCovered: 1 },
    });
    expect(coverageSummary(buildCoverage(fixtureData, SPRING)).bySigle).toEqual({
      INF3405: { universitiesCovered: 0 },
      INF3710: { universitiesCovered: 1 },
      LOG3430: { universitiesCovered: 1 },
    });
  });

  it('le meilleur candidat compte, pas les suivants', () => {
    const summary = coverageSummary(buildCoverage(fixtureData, ALL));
    // INF3710 à NTU : CSIE3010 (élevée) puis CSIE3040 (moyenne) ; seul le premier est compté.
    expect(summary.byUniversity['ntu-tw']).toEqual({ coveredSigles: 3, best: { elevee: 1, moyenne: 2, faible: 0 } });
  });
});
