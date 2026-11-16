import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HostCourseOut, MatchOut, SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { fixtureData } from '../../test/fixtures';
import { rankUniversities } from '../rank';
import { COUNTRY_ORDER, MAX_BEST_PAIRS, countrySummary, universityStats, type UniversityStats } from './stats';

const pairCount = (s: UniversityStats): number => s.matches.elevee + s.matches.moyenne + s.matches.faible;

const withHosts = (change: (c: HostCourseOut) => HostCourseOut): SiteData => ({
  ...fixtureData,
  hostCourses: fixtureData.hostCourses.map(change),
});

/** Statut de chaque université d'après `universityStats`. */
const statuses = (data: SiteData) => Object.fromEntries([...universityStats(data)].map(([id, s]) => [id, s.status]));

describe('universityStats', () => {
  const stats = universityStats(fixtureData);

  it('une entrée par université, dans l’ordre des données', () => {
    expect([...stats.keys()]).toEqual(['ntu-tw', 'nycu-tw', 'ncku-tw', 'tohoku-jp']);
  });

  it('compte les cours par cycle, description et trimestre', () => {
    expect(stats.get('ntu-tw')).toMatchObject({ courses: 6, undergrad: 5, grad: 1, withDescription: 6, fall: 4, spring: 1, termUnknown: 1 });
    expect(stats.get('nycu-tw')).toMatchObject({ courses: 1, undergrad: 1, grad: 0, withDescription: 1, fall: 1, spring: 0, termUnknown: 0 });
  });

  it('un cours des deux trimestres compte dans chacun ; une description blanche ne compte pas', () => {
    const data = withHosts((c) => (c.id === 1 ? { ...c, terms: ['fall', 'spring'], description: '  ' } : c));
    expect(universityStats(data).get('ntu-tw')).toMatchObject({ courses: 6, fall: 4, spring: 2, termUnknown: 1, withDescription: 5 });
  });

  it('compte les paires de ses cours par niveau et liste les sigles de Poly', () => {
    expect(stats.get('ntu-tw')).toMatchObject({
      matches: { elevee: 1, moyenne: 3, faible: 2 },
      polySiglesMatched: ['INF3405', 'INF3710', 'LOG3430'],
    });
    expect(stats.get('nycu-tw')).toMatchObject({ matches: { elevee: 1, moyenne: 0, faible: 0 }, polySiglesMatched: ['INF3710'] });
  });

  it('université sans cours : tout à zéro, sans paire ni date de collecte', () => {
    expect(stats.get('ncku-tw')).toEqual({
      courses: 0,
      undergrad: 0,
      grad: 0,
      withDescription: 0,
      fall: 0,
      spring: 0,
      termUnknown: 0,
      matches: { elevee: 0, moyenne: 0, faible: 0 },
      polySiglesMatched: [],
      bestPairs: [],
      oldestCollectedAt: null,
      latestCollectedAt: null,
      status: 'catalogue_non_public',
    });
  });

  it('université avec des cours mais sans paire', () => {
    expect(stats.get('tohoku-jp')).toMatchObject({
      courses: 1,
      matches: { elevee: 0, moyenne: 0, faible: 0 },
      polySiglesMatched: [],
      bestPairs: [],
      status: 'ok',
    });
  });

  it('garde au plus cinq paires : niveau, puis contenu couvert, puis code du cours', () => {
    const best = stats.get('ntu-tw')!.bestPairs;
    expect(best.map((p) => [p.match.level, p.poly.sigle, p.course.code])).toEqual([
      ['elevee', 'INF3710', 'CSIE3010'],
      ['moyenne', 'LOG3430', 'CSIE3020'],
      ['moyenne', 'INF3710', 'CSIE3040'],
      ['moyenne', 'INF3405', 'CSIE3060'],
      ['faible', 'LOG3430', 'CSIE3030'],
    ]);
    for (const p of best) {
      expect(p.course.id).toBe(p.match.hostCourseId);
      expect(p.poly.sigle).toBe(p.match.polySigle);
    }
  });

  it('deux paires du même cours à égalité : départagées par sigle de Poly', () => {
    const m = fixtureData.matches.find((x) => x.polySigle === 'INF3710' && x.hostCourseId === 1)!;
    const data = { ...fixtureData, matches: [{ ...m, polySigle: 'LOG3430' }, ...fixtureData.matches] };
    const best = universityStats(data).get('ntu-tw')!.bestPairs;
    expect(best.slice(0, 2).map((p) => [p.poly.sigle, p.course.code])).toEqual([
      ['INF3710', 'CSIE3010'],
      ['LOG3430', 'CSIE3010'],
    ]);
  });

  it('dates de collecte extrêmes, comparées comme instants ; un texte qui n’est pas une date est ignoré', () => {
    // En texte, « …:34Z » passerait après « …:34.641Z » et « inconnue » après toutes les dates.
    const at = new Map([
      [1, 'inconnue'],
      [2, '2026-11-13T02:21:34.641Z'],
      [3, '2026-11-10T20:03:03.388Z'],
      [4, '2026-11-13T02:21:34Z'],
      [5, '2026-11-12T23:59:59Z'],
      [6, '2026-11-11'],
    ]);
    const data = withHosts((c) => ({ ...c, collectedAt: at.get(c.id) ?? c.collectedAt }));
    expect(universityStats(data).get('ntu-tw')).toMatchObject({
      oldestCollectedAt: '2026-11-10T20:03:03.388Z',
      latestCollectedAt: '2026-11-13T02:21:34.641Z',
    });
    expect(stats.get('nycu-tw')).toMatchObject({ oldestCollectedAt: '2026-11-20', latestCollectedAt: '2026-11-20' });
  });

  it('statut : catalogue non public d’abord, puis catalogue non lu, comme le classement', () => {
    const unread = { ...fixtureData, meta: { ...fixtureData.meta, unreadCatalogs: ['nycu-tw', 'ncku-tw'] } };
    expect(statuses(fixtureData)).toEqual({ 'ntu-tw': 'ok', 'nycu-tw': 'ok', 'ncku-tw': 'catalogue_non_public', 'tohoku-jp': 'ok' });
    expect(statuses(unread)).toEqual({
      'ntu-tw': 'ok',
      'nycu-tw': 'catalogue_non_lu',
      'ncku-tw': 'catalogue_non_public',
      'tohoku-jp': 'ok',
    });
    for (const data of [fixtureData, unread]) {
      for (const countryCode of COUNTRY_ORDER) {
        for (const r of rankUniversities({ data, countryCode, term: 'automne', selectedSigles: [] })) {
          expect(statuses(data)[r.university.id], r.university.id).toBe(r.status);
        }
      }
    }
  });

  it('une paire dont le cours d’accueil est absent n’est comptée nulle part', () => {
    const data = { ...fixtureData, matches: [...fixtureData.matches, { ...fixtureData.matches[0], hostCourseId: 999 }] };
    expect([...universityStats(data).values()].reduce((n, s) => n + pairCount(s), 0)).toBe(fixtureData.matches.length);
    expect(countrySummary(data).reduce((n, c) => n + c.matches, 0)).toBe(fixtureData.matches.length);
  });
});

describe('countrySummary', () => {
  it('résume chaque pays dans l’ordre CN, JP, KR, TW, même sans université', () => {
    expect(countrySummary(fixtureData)).toEqual([
      { countryCode: 'CN', universities: 0, courses: 0, matches: 0 },
      { countryCode: 'JP', universities: 1, courses: 1, matches: 0 },
      { countryCode: 'KR', universities: 0, courses: 0, matches: 0 },
      { countryCode: 'TW', universities: 3, courses: 7, matches: 7 },
    ]);
  });
});

/** Export versionné du site (site/public/data), lu tel quel. */
function readPublishedData(): SiteData {
  const read = (file: string): unknown => JSON.parse(readFileSync(resolve('site/public/data', `${file}.json`), 'utf8'));
  return {
    meta: read('meta'),
    universities: read('universities'),
    polyCourses: read('poly-courses'),
    hostCourses: read('host-courses'),
    matches: read('matches'),
    notions: read('notions'),
  } as SiteData;
}

describe('données publiées', () => {
  const data = readPublishedData();
  const stats = universityStats(data);
  const hostById = new Map(data.hostCourses.map((c) => [c.id, c]));
  const RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };
  /** Niveau puis contenu couvert en un seul nombre (le contenu couvert est entre 0 et 1). */
  const strength = (m: MatchOut): number => RANK[m.level] * 10 + m.contentScore;

  it('une entrée par université (15), dans l’ordre des données', () => {
    expect(data.universities).toHaveLength(15);
    expect([...stats.keys()]).toEqual(data.universities.map((u) => u.id));
  });

  it('les 1 492 cours et les 489 paires se répartissent entre les universités sans perte', () => {
    const all = [...stats.values()];
    expect(data.hostCourses).toHaveLength(1492);
    expect(data.matches).toHaveLength(489);
    expect(all.reduce((n, s) => n + s.courses, 0)).toBe(1492);
    expect(all.reduce((n, s) => n + pairCount(s), 0)).toBe(489);
  });

  it('chaque pays totalise ses universités, et les pays tout l’export', () => {
    const summary = countrySummary(data);
    expect(summary.map((c) => [c.countryCode, c.universities])).toEqual([
      ['CN', 3],
      ['JP', 4],
      ['KR', 4],
      ['TW', 4],
    ]);
    for (const c of summary) {
      const own = data.universities.filter((u) => u.countryCode === c.countryCode).map((u) => stats.get(u.id)!);
      expect(c.courses, c.countryCode).toBe(own.reduce((n, s) => n + s.courses, 0));
      expect(c.matches, c.countryCode).toBe(own.reduce((n, s) => n + pairCount(s), 0));
    }
    expect(summary.reduce((n, c) => n + c.universities, 0)).toBe(15);
    expect(summary.reduce((n, c) => n + c.courses, 0)).toBe(1492);
    expect(summary.reduce((n, c) => n + c.matches, 0)).toBe(489);
  });

  it('chiffres de chaque université cohérents entre eux', () => {
    for (const [id, s] of stats) {
      expect(s.undergrad + s.grad, id).toBe(s.courses);
      expect(s.withDescription, id).toBeLessThanOrEqual(s.courses);
      expect(s.fall + s.spring + s.termUnknown, id).toBeGreaterThanOrEqual(s.courses);
      expect(s.oldestCollectedAt === null, id).toBe(s.courses === 0);
      expect(s.latestCollectedAt === null, id).toBe(s.courses === 0);
      if (s.oldestCollectedAt !== null && s.latestCollectedAt !== null) {
        expect(Date.parse(s.oldestCollectedAt), id).toBeLessThanOrEqual(Date.parse(s.latestCollectedAt));
      }
      expect(s.polySiglesMatched, id).toEqual([...new Set(s.polySiglesMatched)].sort());
    }
  });

  it('meilleures paires : les plus fortes de l’université, dans l’ordre, au plus cinq', () => {
    for (const [id, s] of stats) {
      const own = data.matches.filter((m) => hostById.get(m.hostCourseId)?.universityId === id);
      const strongest = own.map(strength).sort((a, b) => b - a).slice(0, MAX_BEST_PAIRS);
      expect(s.bestPairs.map((p) => strength(p.match)), id).toEqual(strongest);
      s.bestPairs.forEach((p, i) => {
        const next = s.bestPairs[i + 1];
        if (next && strength(next.match) === strength(p.match)) expect(p.course.code <= next.course.code, id).toBe(true);
      });
    }
  });

  it('statut de chaque université identique à celui du classement', () => {
    for (const countryCode of COUNTRY_ORDER) {
      for (const r of rankUniversities({ data, countryCode, term: 'automne', selectedSigles: [] })) {
        expect(stats.get(r.university.id)!.status, r.university.id).toBe(r.status);
      }
    }
  });
});
