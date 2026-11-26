import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HostCourseOut, MatchOut, SiteData } from '../../../../shared/siteData';
import { UNIVERSITY_FACTS, type Level, type University } from '../../../../shared/types';
import { fixtureData } from '../../test/fixtures';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { rankUniversities } from '../rank';
import {
  COUNTRY_ORDER,
  MAX_BEST_PAIRS,
  UNIVERSITY_FACT_ROWS,
  countrySummary,
  factRows,
  programList,
  termSpan,
  universityStats,
  type DisplayedFact,
  type FactRow,
  type UniversityStats,
} from './stats';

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

  it('compte les cours dont la source dit qu’ils sont donnés en anglais', () => {
    // CSIE3060 est de langue non précisée.
    expect(stats.get('ntu-tw')).toMatchObject({ courses: 6, english: 5 });
    expect(stats.get('nycu-tw')).toMatchObject({ courses: 1, english: 1 });
    const unknown = withHosts((c) => ({ ...c, language: 'unknown' }));
    expect(universityStats(unknown).get('ntu-tw')).toMatchObject({ courses: 6, english: 0 });
  });

  it('université sans cours : tout à zéro, sans paire ni date de collecte', () => {
    expect(stats.get('ncku-tw')).toEqual({
      courses: 0,
      english: 0,
      undergrad: 0,
      grad: 0,
      withDescription: 0,
      fall: 0,
      spring: 0,
      termUnknown: 0,
      matches: { elevee: 0, moyenne: 0, faible: 0 },
      polySiglesMatched: [],
      bestPairs: [],
      coverage: [],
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
      coverage: [],
      status: 'ok',
    });
  });

  it('couverture : chaque cours de Poly apparié, par sigle, avec son nombre de paires et la plus forte', () => {
    const coverage = stats.get('ntu-tw')!.coverage;
    expect(coverage.map((c) => [c.poly.sigle, c.pairs, c.best.course.code, c.best.match.level])).toEqual([
      // CSIE3050 et CSIE3060 couvrent INF3405 à 50 % : la paire moyenne l’emporte sur la faible.
      ['INF3405', 2, 'CSIE3060', 'moyenne'],
      ['INF3710', 2, 'CSIE3010', 'elevee'],
      ['LOG3430', 2, 'CSIE3020', 'moyenne'],
    ]);
    for (const c of coverage) {
      expect(c.best.poly).toBe(c.poly);
      expect(c.best.match.polySigle).toBe(c.poly.sigle);
    }
    expect(stats.get('nycu-tw')!.coverage.map((c) => [c.poly.sigle, c.pairs])).toEqual([['INF3710', 1]]);
  });

  it('couverture : à égalité de niveau, le contenu couvert puis le code du cours départagent', () => {
    // Deux paires faibles de LOG3430 : la plus couverte gagne, puis, à égalité, le plus petit code.
    const extra = [
      { ...fixtureData.matches[4]!, hostCourseId: 5, contentScore: 0.9 },
      { ...fixtureData.matches[4]!, hostCourseId: 6, contentScore: 0.9 },
    ];
    const data = { ...fixtureData, matches: fixtureData.matches.filter((m) => m.polySigle !== 'LOG3430' || m.hostCourseId !== 2).concat(extra) };
    const log = universityStats(data).get('ntu-tw')!.coverage.find((c) => c.poly.sigle === 'LOG3430')!;
    expect([log.pairs, log.best.course.code]).toEqual([3, 'CSIE3050']);
  });

  it('couverture : un cours de Poly absent des données n’y figure pas, mais reste dans les sigles appariés', () => {
    const data = { ...fixtureData, polyCourses: fixtureData.polyCourses.filter((p) => p.sigle !== 'INF3405') };
    const s = universityStats(data).get('ntu-tw')!;
    expect(s.coverage.map((c) => c.poly.sigle)).toEqual(['INF3710', 'LOG3430']);
    expect(s.polySiglesMatched).toEqual(['INF3405', 'INF3710', 'LOG3430']);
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

  it('ajoute les autres pays des données après les quatre, dans l’ordre de leur nom', () => {
    const [first] = fixtureData.universities;
    const data: SiteData = {
      ...fixtureData,
      universities: [
        ...fixtureData.universities,
        { ...first!, id: 'b-se', countryCode: 'SE' },
        { ...first!, id: 'a-de', countryCode: 'DE' },
      ],
    };
    expect(countrySummary(data).slice(4)).toEqual([
      { countryCode: 'DE', universities: 1, courses: 0, matches: 0 },
      { countryCode: 'SE', universities: 1, courses: 0, matches: 0 },
    ]);
  });
});

const ntu = fixtureData.universities.find((u) => u.id === 'ntu-tw')!;
const ncku = fixtureData.universities.find((u) => u.id === 'ncku-tw')!;
const values = (u: University) => factRows(u).map((r) => [r.fact, r.value]);

/**
 * Échoue si un libellé ou une valeur contient un mot que le site ne doit jamais employer. Les commentaires de
 * l'entente sont rendus comme sur la fiche : cités tels quels, entre guillemets, avec leur source (`QuotedText`).
 */
function expectNoForbiddenFacts(rows: FactRow[]): void {
  const el = document.createElement('div');
  for (const r of rows) {
    el.append(`${r.label} : `);
    if (r.fact === 'exchange.comments' && r.provenance) {
      const q = document.createElement('span');
      q.setAttribute('data-cited-from', r.provenance.url);
      q.textContent = `« ${r.value} »`;
      el.append(q);
    } else el.append(r.value);
    el.append('\n');
  }
  expectNoForbiddenWords(el);
}

describe('UNIVERSITY_FACT_ROWS', () => {
  it('décrit chaque fait sauf les coordonnées, dans l’ordre des faits, avec un libellé propre à chacun', () => {
    expect(UNIVERSITY_FACT_ROWS.map((r) => r.fact)).toEqual(UNIVERSITY_FACTS.filter((f) => f !== 'coordinates'));
    const labels = UNIVERSITY_FACT_ROWS.map((r) => r.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.every((l) => l.trim() !== '')).toBe(true);
  });
});

describe('factRows', () => {
  it('met en forme les faits publiés de NTU, dans l’ordre, sans les faits non publiés', () => {
    expect(values(ntu)).toEqual([
      ['name', 'National Taiwan University'],
      ['city', 'Taipei'],
      ['website', 'https://www.ntu.example.tw/'],
      ['catalogUrl', 'https://www.ntu.example.tw/catalog'],
      ['creditSystem', 'crédits locaux'],
      ['contactHoursPerCredit', '18 h de contact par crédit'],
      ['terms.fall.start', '14 septembre 2026'],
      ['terms.fall.end', '25 décembre 2026'],
      ['terms.fall.examsEnd', '15 janvier 2027'],
      ['terms.spring.start', '22 février 2027'],
      ['terms.spring.end', '11 juin 2027'],
      ['terms.spring.examsEnd', '25 juin 2027'],
      ['catalogPublic', 'oui'],
    ]);
  });

  it('ECTS et catalogue non public ; ni adresse de catalogue ni heures par crédit quand elles manquent', () => {
    const rows = Object.fromEntries(values(ncku));
    expect(rows).toMatchObject({ creditSystem: 'ECTS', catalogPublic: 'non' });
    expect(rows).not.toHaveProperty('catalogUrl');
    expect(rows).not.toHaveProperty('contactHoursPerCredit');
  });

  it('« catalogue public : oui » sans source n’est pas affiché (pas encore vérifié)', () => {
    const unchecked = { ...ntu, catalogPublic: true, provenance: { ...ntu.provenance, catalogPublic: undefined } };
    expect(Object.fromEntries(values(unchecked))).not.toHaveProperty('catalogPublic');
  });

  it('heures par crédit telles que publiées, avec la virgule décimale', () => {
    const row = factRows({ ...ntu, contactHoursPerCredit: 11.25 }).find((r) => r.fact === 'contactHoursPerCredit');
    expect(row?.value).toBe('11,25 h de contact par crédit');
  });

  it('omet les dates non publiées et un trimestre absent', () => {
    const u: University = { ...ntu, terms: { fall: { start: '2026-09-01', end: null, examsEnd: '2026-12-18' }, spring: null } };
    expect(values(u).filter(([fact]) => fact.startsWith('terms.'))).toEqual([
      ['terms.fall.start', '1er septembre 2026'],
      ['terms.fall.examsEnd', '18 décembre 2026'],
    ]);
  });

  it('une date blanche compte comme non publiée, comme pour la vérification des sources', () => {
    const u: University = { ...ntu, terms: { fall: { start: '', end: '  ', examsEnd: '2026-12-18' }, spring: null } };
    expect(values(u).filter(([fact]) => fact.startsWith('terms.'))).toEqual([['terms.fall.examsEnd', '18 décembre 2026']]);
  });

  it('texte publié sans espaces autour ; un texte blanc compte comme non publié', () => {
    const rows = Object.fromEntries(values({ ...ntu, restrictions: '  GEM students may take up to 3 courses.\n', exchangeContact: '  ' }));
    expect(rows.restrictions).toBe('GEM students may take up to 3 courses.');
    expect(rows).not.toHaveProperty('exchangeContact');
  });

  it('faits de l’entente MoveOn tels que publiés, programmes séparés par des virgules ; absents sans `exchange`', () => {
    const u: University = {
      ...ntu,
      exchange: {
        places: '5 places disponibles pour 2026-2027',
        applications: '0 candidature (2025-2026)',
        gpa: '2.5/4',
        languages: '  ',
        programs: 'Génie civil|| Génie logiciel||',
      },
    };
    expect(values(u).filter(([fact]) => fact.startsWith('exchange.'))).toEqual([
      ['exchange.places', '5 places disponibles pour 2026-2027'],
      ['exchange.applications', '0 candidature (2025-2026)'],
      ['exchange.gpa', '2.5/4'],
      ['exchange.programs', 'Génie civil, Génie logiciel'],
    ]);
    expect(programList(u)).toEqual(['Génie civil', 'Génie logiciel']);
    expect(programList(ntu)).toEqual([]);
    expect(values(ntu).some(([fact]) => fact.startsWith('exchange.'))).toBe(false);
  });

  it('faits de la fiche détaillée tels que publiés, après ceux de la liste ; non publiés omis', () => {
    const u: University = {
      ...ntu,
      exchange: {
        places: null, applications: null, gpa: null, languages: null, programs: null,
        languageRequirements: 'B2 en anglais',
        housing: 'Oui',
        fallTerm: null,
        winterTerm: 'Janvier à juin',
        comments: '  ',
      },
    };
    expect(factRows(u).filter((r) => r.fact.startsWith('exchange.')).map((r) => [r.label, r.value])).toEqual([
      ['Exigences linguistiques', 'B2 en anglais'],
      ['Résidences disponibles', 'Oui'],
      ['Session d’hiver (dates approximatives)', 'Janvier à juin'],
    ]);
  });

  it('joint la source de chaque fait, rien quand elle n’a pas été relevée', () => {
    const row = (fact: DisplayedFact) => factRows(ntu).find((r) => r.fact === fact);
    expect(row('contactHoursPerCredit')?.provenance).toMatchObject({ quote: 'One credit equals 18 hours of contact' });
    expect(row('terms.fall.start')?.provenance).toMatchObject({ quote: 'Fall semester begins Sep 14' });
    // Le fixture ne relève pas la source du site web : la ligne reste, sans source.
    expect(row('website')).toMatchObject({ value: 'https://www.ntu.example.tw/', provenance: undefined });
  });

  it('aucun mot interdit dans les libellés ni dans les valeurs', () => {
    expectNoForbiddenFacts(fixtureData.universities.flatMap((u) => factRows(u)));
  });
});

describe('termSpan', () => {
  it('du début à la fin des examens', () => {
    expect(termSpan({ start: '2026-09-14', end: '2026-12-25', examsEnd: '2027-01-15' })).toEqual({ start: '2026-09-14', end: '2027-01-15' });
  });

  it('sans fin des examens, jusqu’à la fin du trimestre', () => {
    expect(termSpan({ start: '2026-09-01', end: '2026-12-14', examsEnd: null })).toEqual({ start: '2026-09-01', end: '2026-12-14' });
  });

  it('borne non publiée ou trimestre absent : null', () => {
    expect(termSpan({ start: null, end: null, examsEnd: '2026-08-05' })).toEqual({ start: null, end: '2026-08-05' });
    expect(termSpan({ start: '2026-09-14', end: null, examsEnd: null })).toEqual({ start: '2026-09-14', end: null });
    expect(termSpan(null)).toEqual({ start: null, end: null });
  });

  it('date blanche : non publiée, sans masquer la fin du trimestre', () => {
    expect(termSpan({ start: ' ', end: '2026-12-14', examsEnd: '' })).toEqual({ start: null, end: '2026-12-14' });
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
  /** Faits affichés de chaque fiche, avec l'identifiant de l'université. */
  const facts = data.universities.flatMap((u) => factRows(u).map((r) => ({ id: u.id, ...r })));

  it('une entrée par université (136), dans l’ordre des données', () => {
    expect(data.universities).toHaveLength(136);
    expect([...stats.keys()]).toEqual(data.universities.map((u) => u.id));
  });

  it('les 2 386 cours et les 1 363 paires se répartissent entre les universités sans perte', () => {
    const all = [...stats.values()];
    expect(data.hostCourses).toHaveLength(2386);
    expect(data.matches).toHaveLength(1363);
    expect(all.reduce((n, s) => n + s.courses, 0)).toBe(2386);
    expect(all.reduce((n, s) => n + pairCount(s), 0)).toBe(1363);
  });

  it('chaque pays totalise ses universités, et les pays tout l’export', () => {
    const summary = countrySummary(data);
    expect(summary.slice(0, 4).map((c) => [c.countryCode, c.universities])).toEqual([
      ['CN', 3],
      ['JP', 4],
      ['KR', 4],
      ['TW', 4],
    ]);
    // Les 32 autres pays de MoveOn suivent ; la France en compte le plus.
    expect(summary).toHaveLength(36);
    expect(summary.find((c) => c.countryCode === 'FR')?.universities).toBe(36);
    for (const c of summary) {
      const own = data.universities.filter((u) => u.countryCode === c.countryCode).map((u) => stats.get(u.id)!);
      expect(c.courses, c.countryCode).toBe(own.reduce((n, s) => n + s.courses, 0));
      expect(c.matches, c.countryCode).toBe(own.reduce((n, s) => n + pairCount(s), 0));
    }
    expect(summary.reduce((n, c) => n + c.universities, 0)).toBe(136);
    expect(summary.reduce((n, c) => n + c.courses, 0)).toBe(2386);
    expect(summary.reduce((n, c) => n + c.matches, 0)).toBe(1363);
  });

  it('chiffres de chaque université cohérents entre eux', () => {
    for (const [id, s] of stats) {
      expect(s.undergrad + s.grad, id).toBe(s.courses);
      expect(s.english, id).toBeLessThanOrEqual(s.courses);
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

  it('couverture : tous les cours de Poly appariés, chacun avec toutes ses paires et la plus forte', () => {
    for (const [id, s] of stats) {
      const own = data.matches.filter((m) => hostById.get(m.hostCourseId)?.universityId === id);
      expect(s.coverage.map((c) => c.poly.sigle), id).toEqual(s.polySiglesMatched);
      expect(s.coverage.reduce((n, c) => n + c.pairs, 0), id).toBe(own.length);
      for (const c of s.coverage) {
        const strongest = Math.max(...own.filter((m) => m.polySigle === c.poly.sigle).map(strength));
        expect(strength(c.best.match), `${id} ${c.poly.sigle}`).toBe(strongest);
      }
    }
  });

  it('statut de chaque université identique à celui du classement', () => {
    for (const countryCode of COUNTRY_ORDER) {
      for (const r of rankUniversities({ data, countryCode, term: 'automne', selectedSigles: [] })) {
        expect(stats.get(r.university.id)!.status, r.university.id).toBe(r.status);
      }
    }
  });

  it('chaque fait affiché a sa source ; aucun mot interdit', () => {
    expect(facts.filter((r) => r.provenance === undefined).map((r) => `${r.id} ${r.fact}`)).toEqual([]);
    expectNoForbiddenFacts(facts);
  });

  it('chaque date de trimestre publiée devient un jour lisible ; heures par crédit sans arrondi', () => {
    // Les 54 dates publiées, aucune laissée en AAAA-MM-JJ.
    const dates = facts.filter((r) => r.fact.startsWith('terms.'));
    expect(dates).toHaveLength(54);
    for (const r of dates) expect(r.value, `${r.id} ${r.fact}`).toMatch(/^(1er|[2-9]|[12]\d|3[01]) \p{Ll}+ 20\d\d$/u);
    const hours = new Map(facts.filter((r) => r.fact === 'contactHoursPerCredit').map((r) => [r.id, r.value]));
    expect(hours.size).toBe(11);
    expect(hours.get('doshisha-jp')).toBe('11,25 h de contact par crédit');
    expect(hours.get('ntu-tw')).toBe('16 h de contact par crédit');
  });

  it('étendue de chaque trimestre publié : le début précède la fin', () => {
    for (const u of data.universities) {
      for (const span of [termSpan(u.terms.fall), termSpan(u.terms.spring)]) {
        if (span.start !== null && span.end !== null) expect(Date.parse(span.start), u.id).toBeLessThan(Date.parse(span.end));
      }
    }
  });
});
