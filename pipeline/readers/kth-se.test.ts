import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import './index.js';
import { readKthCourses } from './kth-se.js';
import { codesFromSearch, courseUrl, searchUrl } from './kth-se.discover.js';

function fixture(name: string): Buffer {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
}
function page(code: string) {
  return { url: courseUrl(code), body: fixture(`kth-se-${code}.html`), contentType: 'text/html; charset=utf-8' };
}

describe('lecteur kth-se', () => {
  it('est enregistré sous le nom kth-se', () => {
    expect(getReader('kth-se')).toBe(readKthCourses);
  });

  it('lit tous les champs d’un cours de deuxième cycle (DD2257)', () => {
    const [course] = readKthCourses([page('DD2257')]);
    expect(course).toMatchObject({
      code: 'DD2257',
      title: 'Visualization',
      credits: 7.5,
      contactHours: null,
      language: 'en',
      terms: ['fall'],
      level: 'grad',
      sourceUrl: 'https://www.kth.se/student/kurser/kurs/DD2257?l=en',
    });
    expect(course.description).toMatch(/^Data structures and algorithms for visualisation of spatio-temporal data sets/);
    expect(course.outline).toMatch(/^After completing the course with a passing grade the student should be able to/);
  });

  it('lit un cours de premier cycle offert à l’automne et au printemps (SF1698)', () => {
    const [course] = readKthCourses([page('SF1698')]);
    expect(course).toMatchObject({
      code: 'SF1698',
      title: 'Discrete Mathematics',
      credits: 7.5,
      language: 'en',
      terms: ['fall', 'spring'],
      level: 'undergrad',
    });
    expect(course.description).toMatch(/^Prime numbers, the Fundamental Theorem of Arithmetic/);
  });

  it('sans occurrence affichée, lit la langue des occurrences dans l’état embarqué de la page (DD2380)', () => {
    const [course] = readKthCourses([page('DD2380')]);
    expect(course).toMatchObject({ code: 'DD2380', language: 'en', terms: ['fall'] });
  });

  it('langue des occurrences : anglais si une occurrence est en anglais, autre si aucune, inconnue sans donnée', () => {
    const state = (langs: string[]) =>
      `<h1>XX2000 Test 7.5 credits</h1><script>window.__compressedData__DATA = "${encodeURIComponent(
        JSON.stringify({ courseData: { roundsBySemester: { 20262: langs.map((l) => ({ round_tutoring_language: l })) } } }),
      )}";</script>`;
    const read = (html: string) => readKthCourses([{ url: courseUrl('XX2000'), body: Buffer.from(html), contentType: 'text/html' }])[0].language;
    expect(read(state(['Swedish', 'English']))).toBe('en');
    expect(read(state(['Swedish']))).toBe('other');
    expect(read(state([]))).toBe('unknown');
    expect(read('<h1>XX2000 Test 7.5 credits</h1><script>window.__compressedData__DATA = "%7B";</script>')).toBe('unknown');
  });

  it('ne garde qu’un exemplaire d’un code lu deux fois', () => {
    expect(readKthCourses([page('SF1698'), page('DD2257'), page('SF1698')]).map((c) => c.code)).toEqual(['SF1698', 'DD2257']);
  });

  it('refuse une page sans titre de cours', () => {
    expect(() => readKthCourses([{ url: courseUrl('XX1000'), body: Buffer.from('<h1>404</h1>'), contentType: 'text/html' }])).toThrow(
      /illisible/,
    );
  });
});

describe('découverte kth-se', () => {
  it('construit l’adresse de recherche avec l’option « cours donnés en anglais »', () => {
    expect(searchUrl('SF1')).toBe('https://www.kth.se/student/kurser/intern-api/sok/en?pattern=SF1&showOptions%5B%5D=onlyEnglish');
  });

  it('retient les codes du préfixe interrogé, sans projet de fin d’études ni cours sans occurrence', () => {
    const json = JSON.parse(fixture('kth-se-search-SF1.json').toString('utf8'));
    expect(codesFromSearch(json, 'SF1')).toEqual(['SF1610', 'SF1698', 'SF1685', 'SF1684', 'SF1811', 'SF1900', 'SF1690', 'SF1686']);
    const extra = {
      searchData: {
        results: [
          ...json.searchData.results,
          { kod: 'SF290X', benamning: 'Degree Project in Mathematics, Second Cycle' },
          { kod: 'SF1999', benamning: 'Sans occurrence', courseHasNoInstances: true },
          { kod: 'SG1000', benamning: 'Autre préfixe' },
          { benamning: 'SF3000 Third cycle' },
        ],
      },
    };
    expect(codesFromSearch(extra, 'SF1')).toHaveLength(8);
  });

  it('refuse une réponse sans liste de résultats', () => {
    expect(() => codesFromSearch({}, 'SF1')).toThrow(/illisible/);
  });
});
