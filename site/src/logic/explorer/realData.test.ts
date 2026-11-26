import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HostCourseOut, SiteData } from '../../../../shared/siteData';
import type { Level } from '../../../../shared/types';
import { buildIndex, facets, highlightRanges, normalizeText, searchCourses, tokenize, type ExplorerQuery } from './search';

/** Fichier de l'export réel du site, lu depuis la racine du dépôt. */
function readJson(file: string): unknown {
  return JSON.parse(readFileSync(resolve('site/public/data', `${file}.json`), 'utf8'));
}

const data = {
  meta: readJson('meta'),
  universities: readJson('universities'),
  polyCourses: readJson('poly-courses'),
  hostCourses: readJson('host-courses'),
  matches: readJson('matches'),
  notions: readJson('notions'),
} as SiteData;
const index = buildIndex(data);

const LEVEL_RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };
/** Caractères qui séparent les mots d'une recherche ; aucun mot n'en contient. */
const SEPARATOR = /[\s,;:!?"«»“”„]/u;
const NON_ASCII = /\P{ASCII}/u;
const count = (keep: (c: HostCourseOut) => boolean): number => data.hostCourses.filter(keep).length;
const sum = (counts: Record<string, number>, keys?: readonly string[]): number =>
  (keys?.length ? keys : Object.keys(counts)).reduce((n, key) => n + (counts[key] ?? 0), 0);

describe('recherche sur les données réelles', () => {
  it('sans texte ni filtre : les 2 386 cours d’accueil, chacun une fois', () => {
    const { total, results } = searchCourses(index, {});
    expect(total).toBe(2386);
    expect(data.hostCourses).toHaveLength(2386);
    expect(new Set(results.map((r) => r.course.id)).size).toBe(2386);
  });

  it('avec correspondances : autant de cours que d’identifiants distincts dans matches.json', () => {
    const distinct = new Set(data.matches.map((m) => m.hostCourseId));
    const { total, results } = searchCourses(index, { withMatches: true });
    expect(total).toBe(distinct.size);
    expect(results.every((r) => distinct.has(r.course.id))).toBe(true);
    expect(results.reduce((n, r) => n + r.matches.length, 0)).toBe(data.matches.length);
  });

  it('sans texte : ordre des noms d’université, puis des codes', () => {
    const { results } = searchCourses(index, {});
    const sorted = [...results].sort(
      (a, b) => a.university.name.localeCompare(b.university.name, 'fr') || a.course.code.localeCompare(b.course.code, 'fr'),
    );
    expect(results.map((r) => r.course.id)).toEqual(sorted.map((r) => r.course.id));
  });

  it('correspondances de chaque cours : niveau puis score de contenu décroissants', () => {
    for (const { matches } of searchCourses(index, { withMatches: true }).results) {
      const sorted = [...matches].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || b.contentScore - a.contentScore);
      expect(matches).toEqual(sorted);
    }
  });

  it('filtres : les comptes que donnent les données', () => {
    expect(searchCourses(index, { term: 'fall' }).total).toBe(count((c) => c.terms.length === 0 || c.terms.includes('fall')));
    expect(searchCourses(index, { term: 'spring' }).total).toBe(count((c) => c.terms.length === 0 || c.terms.includes('spring')));
    expect(searchCourses(index, { withDescription: true }).total).toBe(count((c) => c.description.trim() !== ''));
    expect(searchCourses(index, { cycle: 'grad' }).total).toBe(count((c) => c.level === 'grad'));
    const chinese = new Set(data.universities.filter((u) => u.countryCode === 'CN').map((u) => u.id));
    expect(chinese).toContain('cityu-hk');
    expect(searchCourses(index, { countryCodes: ['CN'] }).total).toBe(count((c) => chinese.has(c.universityId)));
  });

  it('facettes sans filtre : chaque cours compté une fois par facette', () => {
    const f = facets(index, {});
    // Toutes les universités ont leur facette ; les 115 au catalogue non lu sont à zéro.
    expect(Object.keys(f.universityId)).toHaveLength(136);
    expect(Object.values(f.universityId).filter((n) => n > 0)).toHaveLength(21);
    expect([sum(f.countryCode), sum(f.universityId), sum(f.cycle)]).toEqual([2386, 2386, 2386]);
    for (const u of data.universities) expect(f.universityId[u.id] ?? 0).toBe(count((c) => c.universityId === u.id));
    expect(f.cycle).toEqual({ undergrad: count((c) => c.level === 'undergrad'), grad: count((c) => c.level === 'grad') });
  });

  it('facettes : le compte des valeurs choisies est le total de la recherche', () => {
    const queries: ExplorerQuery[] = [
      { text: 'circuit', countryCodes: ['KR'], cycle: 'grad', term: 'fall' },
      { text: 'machine learning', universityIds: ['kaist-kr', 'ntu-tw'], withDescription: true },
      { countryCodes: ['CN', 'JP'], cycle: 'undergrad', withMatches: true },
    ];
    for (const query of queries) {
      const { total } = searchCourses(index, query);
      const f = facets(index, query);
      expect(total).toBeGreaterThan(0);
      expect(sum(f.countryCode, query.countryCodes)).toBe(total);
      expect(sum(f.universityId, query.universityIds)).toBe(total);
      expect(sum(f.cycle, query.cycle && query.cycle !== 'tous' ? [query.cycle] : undefined)).toBe(total);
    }
  });

  it('un code exact sort en tête avec 120 points', () => {
    for (const course of data.hostCourses.filter((_, i) => i % 50 === 0)) {
      const { results } = searchCourses(index, { text: course.code }, { limit: 5 });
      expect(results[0].score).toBe(120);
      expect(results.filter((r) => r.score === 120).map((r) => r.course.id)).toContain(course.id);
    }
  });

  it('titres coréens : trouvés par un mot du titre ou son début', () => {
    expect(data.hostCourses.find((c) => c.code === 'CS.10001')?.title).toBe('프로그래밍기초');
    for (const text of ['프로그래밍', '프로그래', '기초']) {
      expect(searchCourses(index, { text }).results.map((r) => r.course.code)).toContain('CS.10001');
    }
  });

  it('résultats par score décroissant ; chaque mot surligné dans un champ de chaque cours trouvé', () => {
    for (const text of ['machine learning', 'Naïve Bayes', 'signal', 'KAIST circuit', '10001', '프로그래', 'deep, "learning"']) {
      const tokens = tokenize(text);
      const { total, results } = searchCourses(index, { text });
      expect(total).toBeGreaterThan(0);
      for (let i = 1; i < results.length; i++) expect(results[i].score).toBeLessThanOrEqual(results[i - 1].score);
      for (const { course, university } of results) {
        for (const token of tokens) {
          const found = [course.code, course.title, course.description, university.name].flatMap((field) =>
            highlightRanges(field, [token]).map(([start, end]) => normalizeText(field.slice(start, end))),
          );
          expect(found.length).toBeGreaterThan(0);
          expect(found.every((s) => s.includes(token))).toBe(true);
        }
      }
    }
  });

  it('surlignage : chaque mot retrouvé à sa place dans les titres et les descriptions hors ASCII', () => {
    const texts = new Set([...data.hostCourses.map((c) => c.title), ...data.hostCourses.map((c) => c.description).filter((d) => NON_ASCII.test(d))]);
    // Un texte est faux si une espace ou un séparateur est surligné, ou un autre caractère ne l'est pas.
    const wrong = [...texts].filter((text) => {
      const marks = Array.from({ length: text.length }, () => false);
      for (const [start, end] of highlightRanges(text, tokenize(text))) marks.fill(true, start, end);
      return marks.some((mark, i) => mark === SEPARATOR.test(text[i]));
    });
    expect(wrong).toEqual([]);
  });
});
