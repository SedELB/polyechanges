import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import { findCode, snapshotText } from '../provenance/snapshotText.js';
import './index.js';
import { exchangeInfo, programmeApiUrl, readLundCourses, syllabusUrl } from './lund-se.js';
import { PROGRAMMES } from './lund-se.discover.js';

// Fixtures du 26 nov. 2026 : plans de cours anglais EDAN40 et EDAF05 (pages entières) ; liste du programme D
// réduite aux lignes de EDAN40, EDAF05 et EDAM05 (projet de fin d'études) et à quelques champs.
function fixture(name: string): Buffer {
  return readFileSync(new URL(`./fixtures/lund-se-${name}`, import.meta.url));
}
const syllabus = (code: string, body: Buffer = fixture(`${code}.html`)) => ({
  url: syllabusUrl(code),
  body,
  contentType: 'text/html; charset=utf-8',
});
const programme = (entries: unknown = JSON.parse(fixture('programme-D.json').toString('utf8'))) => ({
  url: programmeApiUrl('D'),
  body: Buffer.from(JSON.stringify(entries)),
  contentType: 'application/json',
});

describe('lecteur lund-se', () => {
  it('est enregistré sous le nom lund-se', () => {
    expect(getReader('lund-se')).toBe(readLundCourses);
  });

  it('lit un cours de deuxième cycle ouvert aux étudiants d’échange (EDAN40, période 4)', () => {
    const [course] = readLundCourses([programme(), syllabus('EDAN40')]);
    expect(course).toMatchObject({
      code: 'EDAN40',
      title: 'Functional Programming',
      credits: 7.5,
      contactHours: null,
      language: 'en',
      terms: ['spring'],
      level: 'grad',
      sourceUrl: 'https://kurser.lth.se/kursplaner/26_27-en/EDAN40.html',
    });
    expect(course.description.split('\n')).toEqual([
      expect.stringMatching(/^The course gives an insight into how the functional programming/),
      expect.stringMatching(/^The philosophy of functional languages\. The programming language Haskell\./),
    ]);
    expect(course.outline?.split('\n')[0]).toBe('Knowledge and understanding');
    expect(course.outline).toContain('be a fluent reader of program written in Haskell');
  });

  it('écarte un cours que la liste du programme ne dit pas ouvert aux étudiants d’échange (EDAF05)', () => {
    expect(readLundCourses([programme(), syllabus('EDAF05')])).toEqual([]);
  });

  it('écarte un cours absent des listes de programmes', () => {
    expect(readLundCourses([syllabus('EDAN40')])).toEqual([]);
  });

  it('lit le premier cycle, le suédois et les deux trimestres', () => {
    const entries = [{ courseCode: 'EDAF05', type: 'programme_course', suitableForeignStudents: true, timePlans: [{ studyPeriods: [{}, null, {}, null] }] }];
    const [course] = readLundCourses([programme(entries), syllabus('EDAF05')]);
    expect(course).toMatchObject({ code: 'EDAF05', credits: 5, level: 'undergrad', language: 'other', terms: ['fall', 'spring'] });
    expect(course.title).toBe('Algorithms, Data Structures and Complexity');
  });

  it('« in English on demand » compte comme anglais ; sans langue écrite : inconnue', () => {
    const html = fixture('EDAN40.html').toString('utf8');
    const onDemand = Buffer.from(html.replace('given in English', 'given in English on demand'));
    expect(readLundCourses([programme(), syllabus('EDAN40', onDemand)])[0].language).toBe('en');
    const none = Buffer.from(html.replace(/<span class="bold">Language of instruction: <\/span>[^<]*/, ''));
    expect(readLundCourses([programme(), syllabus('EDAN40', none)])[0].language).toBe('unknown');
  });

  it('refuse une page sans titre ni code', () => {
    expect(() => readLundCourses([programme(), syllabus('EDAN40', Buffer.from('<html><body></body></html>'))])).toThrow(/sans code ni titre/);
  });

  it('le code se retrouve dans le texte de la copie (position de la provenance)', async () => {
    const text = await snapshotText(fixture('EDAN40.html'), 'text/html');
    expect(findCode(text, 'EDAN40').length).toBeGreaterThan(0);
  });
});

describe('listes de programmes lund-se', () => {
  it('un cours n’est ouvert que si toutes ses lignes le disent, et jamais un projet de fin d’études', () => {
    const info = exchangeInfo([
      programme([
        { courseCode: 'X1', type: 'programme_course', suitableForeignStudents: true },
        { courseCode: 'X1', type: 'programme_course', suitableForeignStudents: false },
        { courseCode: 'X2', type: 'degree_project', suitableForeignStudents: true },
        { courseCode: 'X3', type: 'joint_course', suitableForeignStudents: true, timePlans: [{ studyPeriods: [null, {}, null, null] }] },
      ]),
    ]);
    expect(info.get('X1')?.suitable).toBe(false);
    expect(info.get('X2')?.suitable).toBe(false);
    expect(info.get('X3')).toEqual({ suitable: true, terms: new Set(['fall']) });
  });

  it('les adresses visent l’année 2026/27 et les quatre programmes retenus', () => {
    expect(programmeApiUrl('MMSR')).toBe('https://api.lth.lu.se/lot/courses?programmeCode=MMSR&academicYearId=26_27');
    expect(syllabusUrl('EDAN40')).toBe('https://kurser.lth.se/kursplaner/26_27-en/EDAN40.html');
    expect(PROGRAMMES).toEqual(['D', 'C', 'MMSR', 'MVAR']);
  });
});
