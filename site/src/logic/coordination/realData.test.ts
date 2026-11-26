import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MatchOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, HostTerm, Level, PolyTerm } from '../../../../shared/types';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { rankUniversities, type Candidate } from '../rank';
import { buildCoverage, coverageSummary, type Coverage, type CoverageCell } from './coverage';
import { PAIRS_CSV_HEADER, pairsCsv } from './csv';
import { foldText, pairRows, sortRows, type PairSortKey } from './pairs';
import { compareCandidates, type CycleFilter, type TermFilter } from './selection';

// Export réel (site/public/data), lu une seule fois : il ne peut pas être régénéré, ses totaux sont donc fixes.
const read = <T>(file: string): T => JSON.parse(readFileSync(path.resolve('site/public/data', `${file}.json`), 'utf8')) as T;
const data: SiteData = {
  meta: read('meta'),
  universities: read('universities'),
  polyCourses: read('poly-courses'),
  hostCourses: read('host-courses'),
  matches: read('matches'),
  notions: read('notions'),
};

/** Correspondances de l’export réel. */
const MATCHES = 1363;
const TERMS: readonly TermFilter[] = ['tous', 'automne', 'hiver'];
const CYCLES: readonly CycleFilter[] = ['tous', 'undergrad', 'grad'];
const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];

const hostById = new Map(data.hostCourses.map((c) => [c.id, c]));
const key = (polySigle: string, hostCourseId: number): string => `${polySigle}|${hostCourseId}`;

/** Cases de la matrice, ligne par ligne. */
const cellsOf = (coverage: Coverage): { sigle: string; universityId: string; cell: CoverageCell }[] =>
  coverage.rows.flatMap((row) =>
    coverage.columns.map(({ university }) => ({ sigle: row.sigle, universityId: university.id, cell: coverage.cells[row.sigle]![university.id]! })),
  );
const candidatesOf = (coverage: Coverage): Candidate[] => cellsOf(coverage).flatMap(({ cell }) => cell.candidates);

describe('données réelles : matrice de couverture', () => {
  const coverage = buildCoverage(data, { term: 'tous', cycle: 'tous' });

  it('une ligne par cours comparé, une colonne par université, chaque case présente', () => {
    const compared = data.polyCourses.filter((c) => c.compared).map((c) => c.sigle);
    expect(coverage.rows.map((r) => r.sigle)).toEqual([...compared].sort());
    expect(coverage.rows).toHaveLength(45);
    expect(coverage.columns.map((c) => c.university.countryCode)).toEqual([
      ...Array<CountryCode>(3).fill('CN'),
      ...Array<CountryCode>(4).fill('JP'),
      ...Array<CountryCode>(4).fill('KR'),
      ...Array<CountryCode>(4).fill('TW'),
      'FI',
      ...Array<CountryCode>(4).fill('SE'),
      'CH',
    ]);
    // Dans un même pays, ordre français des noms.
    const universities = coverage.columns.map((c) => c.university);
    const unordered = universities.slice(1).filter((u, i) => u.countryCode === universities[i]!.countryCode && universities[i]!.name.localeCompare(u.name, 'fr') > 0);
    expect(unordered).toEqual([]);
    expect(coverage.columns.every((c) => c.status === 'ok')).toBe(true);
    expect(cellsOf(coverage).filter(({ cell }) => cell === undefined)).toEqual([]);
  });

  it('`tous` : 1 363 candidats en tout, chaque correspondance une seule fois, dans sa case', () => {
    expect(data.matches).toHaveLength(MATCHES);
    const seen = new Map<MatchOut, number>();
    for (const { sigle, universityId, cell } of cellsOf(coverage)) {
      for (const c of cell.candidates) {
        expect([c.match.polySigle, c.course.universityId]).toEqual([sigle, universityId]);
        seen.set(c.match, (seen.get(c.match) ?? 0) + 1);
      }
    }
    expect(candidatesOf(coverage)).toHaveLength(MATCHES);
    expect(data.matches.filter((m) => seen.get(m) !== 1)).toEqual([]);
  });

  it('cases ordonnées : meilleur candidat en tête, niveaux comptés', () => {
    for (const { cell } of cellsOf(coverage)) {
      expect(cell.candidates.slice(1).filter((c, i) => compareCandidates(cell.candidates[i]!, c) > 0)).toEqual([]);
      expect(cell.best).toBe(cell.candidates[0] ?? null);
      expect(LEVELS.map((l) => cell.counts[l])).toEqual(LEVELS.map((l) => cell.candidates.filter((c) => c.match.level === l).length));
    }
  });

  it('automne et hiver : cours du trimestre ou sans trimestre publié ; à eux deux, toutes les correspondances', () => {
    const unknownTerm = data.matches.filter((m) => hostById.get(m.hostCourseId)!.terms.length === 0).length;
    expect(unknownTerm).toBeGreaterThan(0);
    const byTerm = (term: PolyTerm, hostTerm: HostTerm) => {
      const candidates = candidatesOf(buildCoverage(data, { term, cycle: 'tous' }));
      const wrong = candidates.filter((c) => c.termUnknown !== (c.course.terms.length === 0) || !(c.termUnknown || c.course.terms.includes(hostTerm)));
      expect(wrong.map((c) => key(c.match.polySigle, c.course.id))).toEqual([]);
      expect(candidates.filter((c) => c.termUnknown)).toHaveLength(unknownTerm);
      return candidates;
    };
    const fall = byTerm('automne', 'fall');
    const spring = byTerm('hiver', 'spring');
    expect(fall.length).toBeLessThan(MATCHES);
    expect(spring.length).toBeLessThan(MATCHES);
    expect(new Set([...fall, ...spring].map((c) => c.match)).size).toBe(MATCHES);
  });

  it('1er cycle et cycles supérieurs se partagent les correspondances', () => {
    const undergrad = candidatesOf(buildCoverage(data, { term: 'tous', cycle: 'undergrad' }));
    const grad = candidatesOf(buildCoverage(data, { term: 'tous', cycle: 'grad' }));
    expect(undergrad.filter((c) => c.course.level !== 'undergrad')).toEqual([]);
    expect(grad.filter((c) => c.course.level !== 'grad')).toEqual([]);
    expect(undergrad.length).toBeGreaterThan(0);
    expect(grad.length).toBeGreaterThan(0);
    expect(undergrad.length + grad.length).toBe(MATCHES);
  });

  it('totaux : une case couverte compte pour son université et pour son cours', () => {
    const { byUniversity, bySigle } = coverageSummary(coverage);
    const covered = cellsOf(coverage).filter(({ cell }) => cell.best !== null);
    for (const { university } of coverage.columns) {
      const mine = covered.filter((c) => c.universityId === university.id);
      const summary = byUniversity[university.id]!;
      expect(summary.coveredSigles).toBe(mine.length);
      expect(LEVELS.map((l) => summary.best[l])).toEqual(LEVELS.map((l) => mine.filter((c) => c.cell.best!.match.level === l).length));
    }
    for (const row of coverage.rows) {
      expect(bySigle[row.sigle]!.universitiesCovered).toBe(covered.filter((c) => c.sigle === row.sigle).length);
    }
    expect(covered.length).toBeGreaterThan(0);
  });

  it('cohérente avec le classement : chaque paire classée est un candidat de sa case', () => {
    const sigles = coverage.rows.map((r) => r.sigle);
    let ranked = 0;
    for (const term of ['automne', 'hiver'] as const) {
      const cells = buildCoverage(data, { term, cycle: 'tous' }).cells;
      for (const countryCode of ['CN', 'JP', 'KR', 'TW'] as const) {
        for (const { university, pairs } of rankUniversities({ data, countryCode, term, selectedSigles: sigles })) {
          for (const pair of pairs) {
            const offered = new Set(cells[pair.polySigle]![university.id]!.candidates.map((c) => c.match));
            const listed = [pair.best, ...pair.alternatives].filter((c) => c !== null);
            expect(listed.filter((c) => !offered.has(c.match))).toEqual([]);
            ranked += listed.length;
          }
        }
      }
    }
    expect(ranked).toBeGreaterThan(0);
  });
});

describe('données réelles : tableau des paires', () => {
  const rows = pairRows(data);

  it('sans filtre : 1 363 lignes, une par correspondance', () => {
    expect(rows).toHaveLength(MATCHES);
    expect(new Set(rows.map((r) => key(r.polySigle, r.hostCourseId)))).toEqual(new Set(data.matches.map((m) => key(m.polySigle, m.hostCourseId))));
    expect(rows.filter((r) => r.termUnknown !== (r.hostTerms.length === 0))).toEqual([]);
  });

  it('mêmes correspondances que la matrice, pour chaque trimestre et chaque cycle', () => {
    for (const term of TERMS) {
      for (const cycle of CYCLES) {
        const fromCoverage = candidatesOf(buildCoverage(data, { term, cycle })).map((c) => key(c.match.polySigle, c.course.id));
        const fromPairs = pairRows(data, { term, cycle }).map((r) => key(r.polySigle, r.hostCourseId));
        expect(fromPairs.sort(), `${term} / ${cycle}`).toEqual(fromCoverage.sort());
      }
    }
  });

  it('recherche sans accents ni casse', () => {
    const found = pairRows(data, { query: 'donnees' });
    expect(found.length).toBeGreaterThan(0);
    expect(found).toEqual(rows.filter((r) => [r.polySigle, r.polyTitle, r.hostCode, r.hostTitle].some((t) => foldText(t).includes('donnees'))));
    expect(pairRows(data, { query: '  DONNÉES ' })).toEqual(found);
  });

  it('chaque tri garde toutes les lignes ; niveau trié de façon stable', () => {
    const all = new Set(rows);
    for (const sortKey of Object.keys(rows[0]!) as PairSortKey[]) {
      for (const direction of ['asc', 'desc'] as const) {
        const sorted = sortRows(rows, sortKey, direction);
        expect(sorted.length === MATCHES && new Set(sorted).size === MATCHES && sorted.every((r) => all.has(r)), `${sortKey} ${direction}`).toBe(true);
      }
    }
    const byLevel = (order: readonly Level[]) => order.flatMap((l) => rows.filter((r) => r.level === l));
    expect(sortRows(rows, 'level', 'desc')).toEqual(byLevel(LEVELS));
    expect(sortRows(rows, 'level', 'asc')).toEqual(byLevel([...LEVELS].reverse()));
  });
});

describe('données réelles : export CSV', () => {
  const csv = pairsCsv(pairRows(data), data.meta);
  const lines = csv.slice(1).split('\r\n');
  const ending = lines.pop();
  const records = lines.slice(2).map((l) => l.split(';'));
  const column = (header: string): string[] => [...new Set(records.map((r) => r[PAIRS_CSV_HEADER.indexOf(header)]!))];

  it('1 363 + 2 lignes : la mention, les en-têtes, puis une ligne par paire', () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    // Aucun CR ni LF hors des fins de ligne : chaque ligne est un enregistrement entier.
    expect(/\r(?!\n)|(?<!\r)\n/.test(csv)).toBe(false);
    expect(ending).toBe('');
    expect(lines).toHaveLength(MATCHES + 2);
    expect(lines[0]).toBe('Projet étudiant non officiel · critère v1 · niveaux non vérifiés par un humain');
    expect(lines[1]).toBe(PAIRS_CSV_HEADER.join(';'));
    // Aucun texte réel n’a besoin de guillemets : chaque ligne se coupe sur le séparateur.
    expect(lines.filter((l) => l.includes('"'))).toEqual([]);
    expect(records.filter((r) => r.length !== PAIRS_CSV_HEADER.length)).toEqual([]);
  });

  it('valeurs en français, nombres à virgule décimale', () => {
    const outside = (header: string, allowed: readonly string[]) => column(header).filter((v) => !allowed.includes(v));
    expect(outside('Pays', ['Chine', 'Japon', 'Corée', 'Taïwan', 'Suède', 'Suisse', 'Finlande'])).toEqual([]);
    expect(outside('Cycle', ['1er cycle', 'Cycles supérieurs'])).toEqual([]);
    expect(outside('Trimestres', ['automne', 'printemps', 'automne, printemps', 'non publié'])).toEqual([]);
    expect(outside('Niveau', ['élevée', 'moyenne', 'faible'])).toEqual([]);
    expect(outside('Charge', ['conforme', 'trop légère', 'trop lourde', 'inconnue'])).toEqual([]);
    expect(outside('Texte comparé', ['description', 'description et plan de cours', 'titre seulement'])).toEqual([]);
    const unlike = (header: string, pattern: RegExp) => column(header).filter((v) => !pattern.test(v));
    expect(unlike('Crédits Poly', /^\d+$/)).toEqual([]);
    expect(unlike('Crédits d’accueil', /^(\d+(,\d{1,3})?)?$/)).toEqual([]);
    expect(unlike('Contenu couvert (%)', /^\d{1,3}(,\d{1,3})?$/)).toEqual([]);
    expect(unlike('Notions trouvées', /^\d+ sur \d+$/)).toEqual([]);
    expect(unlike('Collecté le', /^(1er|[1-9]|[12]\d|3[01]) [a-zéû]+ 20\d\d$/)).toEqual([]);
    expect(unlike('Source', /^https?:\/\//)).toEqual([]);
  });

  it('n’emploie aucun mot interdit', () => {
    const container = document.createElement('div');
    container.textContent = csv;
    expect(() => expectNoForbiddenWords(container)).not.toThrow();
  });
});
