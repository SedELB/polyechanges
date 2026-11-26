import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import { snapshotText } from '../provenance/snapshotText.js';
import './index.js';
import { htmlText, readAaltoCourses } from './aalto-fi.js';
import { courseUnitUrl, keptUnits, searchUrl } from './aalto-fi.discover.js';

const IDS: Record<string, string> = {
  'CS-C3100': 'aalto-CU-1151001746-20260801',
  'CS-E4660': 'aalto-CU-1151001343-20260801',
};
function fixture(code: string): Buffer {
  return readFileSync(new URL(`./fixtures/aalto-fi-${code}.json`, import.meta.url));
}
function page(code: string, body: Buffer = fixture(code)) {
  return { url: courseUnitUrl(IDS[code]), body, contentType: 'application/json; charset=utf-8' };
}
function edited(code: string, change: (unit: Record<string, any>) => void): Buffer {
  const unit = JSON.parse(fixture(code).toString('utf8'));
  change(unit);
  return Buffer.from(JSON.stringify(unit));
}

describe('lecteur aalto-fi', () => {
  it('est enregistré sous le nom aalto-fi', () => {
    expect(getReader('aalto-fi')).toBe(readAaltoCourses);
  });

  it('lit un cours de master donné à l’automne 2026 (CS-E4660)', () => {
    const [course] = readAaltoCourses([page('CS-E4660')]);
    expect(course).toMatchObject({
      code: 'CS-E4660',
      title: 'Advanced Topics in Software Systems D',
      credits: 5,
      contactHours: null,
      language: 'en',
      terms: ['fall'],
      level: 'grad',
      sourceUrl: 'https://sisu.aalto.fi/kori/api/course-units/aalto-CU-1151001343-20260801',
    });
    expect(course.description).toMatch(/^The course of Advanced Topics in Software Systems has selected topics/);
    expect(course.description).toMatch(/\nMulti-continuum computing\n/);
    expect(course.description).not.toMatch(/<|>/);
    expect(course.outline).toBeTruthy();
  });

  it('cours de bachelor sans enseignement en 2026-2027 : aucun trimestre (CS-C3100)', () => {
    const [course] = readAaltoCourses([page('CS-C3100')]);
    expect(course).toMatchObject({ code: 'CS-C3100', title: 'Computer Graphics', level: 'undergrad', terms: [], credits: 5 });
    // Pas de langue écrite pour 2026-2027 : langues d'évaluation possibles (anglais).
    expect(course.language).toBe('en');
    expect(course.description).toMatch(/^Content: Geometric modelling/);
    expect(course.outline).toMatch(/C\+\+/);
  });

  it('langue d’enseignement autre que l’anglais lue sur la ligne de l’année', () => {
    const body = edited('CS-E4660', (u) => {
      u.additional.en = '<p>2026-2027 Spring III, language of instruction: Finnish</p>';
    });
    const [course] = readAaltoCourses([page('CS-E4660', body)]);
    expect(course).toMatchObject({ language: 'other', terms: ['spring'] });
  });

  it('crédits variables : inconnus ; aucune langue : inconnue', () => {
    const body = edited('CS-C3100', (u) => {
      u.credits = { min: 3, max: 5 };
      u.possibleAttainmentLanguages = [];
    });
    const [course] = readAaltoCourses([page('CS-C3100', body)]);
    expect(course).toMatchObject({ credits: null, language: 'unknown' });
  });

  it('écarte une fiche d’études doctorales et ne garde qu’un exemplaire d’un code', () => {
    const doctoral = edited('CS-E4660', (u) => {
      u.studyLevel = 'urn:code:study-level:postgraduate-studies';
    });
    expect(readAaltoCourses([page('CS-E4660', doctoral)])).toEqual([]);
    expect(readAaltoCourses([page('CS-C3100'), page('CS-C3100')])).toHaveLength(1);
  });

  it('refuse un JSON invalide ou sans code', () => {
    expect(() => readAaltoCourses([page('CS-C3100', Buffer.from('<html>'))])).toThrow(/JSON invalide/);
    const noCode = edited('CS-C3100', (u) => {
      delete u.code;
    });
    expect(() => readAaltoCourses([page('CS-C3100', noCode)])).toThrow(/sans code/);
  });

  it('la copie JSON contient une ligne « code = … » où le collecteur placera le cours', async () => {
    const text = (await snapshotText(fixture('CS-E4660'), 'application/json')).flat();
    expect(text).toContain('code = CS-E4660');
  });

  it('htmlText met paragraphes, listes et <br> sur leurs lignes et décode les entités', () => {
    expect(htmlText('<p>a&#43;b</p><ul><li>x</li><li>y<br />z</li></ul>')).toBe('a+b\nx\ny\nz');
    expect(htmlText(null)).toBe('');
  });
});

describe('découverte aalto-fi', () => {
  it('cherche les cours CS- de la période 2026-2027, 100 par page', () => {
    const url = new URL(searchUrl(200));
    expect(url.origin + url.pathname).toBe('https://sisu.aalto.fi/kori/api/course-unit-search');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      curriculumPeriodId: 'aalto-LV-76',
      fullTextQuery: 'CS-',
      limit: '100',
      start: '200',
    });
  });

  it('retient CS-A, CS-C et CS-E, écarte CS-L, CS-EJ, CS-AJ et les autres départements', () => {
    const { total, units } = keptUnits({
      total: 7,
      searchResults: [
        { id: 'a', code: 'CS-A1110' },
        { id: 'c', code: 'CS-C3100' },
        { id: 'e', code: 'CS-E4660' },
        { id: 'l', code: 'CS-L9000' },
        { id: 'ej', code: 'CS-EJ5491' },
        { id: 'aj', code: 'CS-AJ9999' },
        { id: 'x', code: 'ELEC-E7140' },
      ],
    });
    expect(total).toBe(7);
    expect(units.map((u) => u.code)).toEqual(['CS-A1110', 'CS-C3100', 'CS-E4660']);
  });

  it('refuse une réponse sans searchResults', () => {
    expect(() => keptUnits({})).toThrow(/illisible/);
  });
});
