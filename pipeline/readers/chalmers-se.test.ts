import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import { findCode, snapshotText } from '../provenance/snapshotText.js';
import './index.js';
import { readChalmersCourses } from './chalmers-se.js';
import { PROGRAMMES, programmeCourses, programmeUrl, syllabusUrl } from './chalmers-se.discover.js';

// Fixtures : pages du 26 nov. 2026 réduites à <main>, sans scripts, styles ni attributs class/style.
function fixture(name: string): Buffer {
  return readFileSync(new URL(`./fixtures/chalmers-se-${name}.html`, import.meta.url));
}
function page(code: string, body: Buffer = fixture(code)) {
  return { url: syllabusUrl(code), body, contentType: 'text/html; charset=utf-8' };
}
const edited = (code: string, change: (html: string) => string) => page(code, Buffer.from(change(fixture(code).toString('utf8'))));

describe('lecteur chalmers-se', () => {
  it('est enregistré sous le nom chalmers-se', () => {
    expect(getReader('chalmers-se')).toBe(readChalmersCourses);
  });

  it('lit un cours de deuxième cycle donné à l’automne (DAT151)', () => {
    const [course] = readChalmersCourses([page('DAT151')]);
    expect(course).toMatchObject({
      code: 'DAT151',
      title: 'Programming language technology',
      credits: 7.5,
      contactHours: null,
      language: 'en',
      terms: ['fall'],
      level: 'grad',
      sourceUrl: 'https://www.chalmers.se/en/education/your-studies/find-course-and-programme-syllabi/course-syllabus/DAT151/?acYear=2026/2027',
    });
    expect(course.description).toMatch(/^You will learn about grammars when writing the syntax analysis/);
    expect(course.outline?.split('\n')).toHaveLength(10);
    expect(course.outline).toMatch(/^define the lexical structure of programming languages/);
  });

  it('ne compte que les occurrences ouvertes aux étudiants d’échange (TDA357, premier cycle)', () => {
    // Occurrence 1 : « Open for exchange students No » ; occurrence 2 : « Yes », crédits au printemps.
    const [course] = readChalmersCourses([page('TDA357')]);
    expect(course).toMatchObject({ code: 'TDA357', title: 'Databases', level: 'undergrad', terms: ['spring'], language: 'en' });
    expect(course.outline?.split('\n').slice(0, 2)).toEqual([
      'On successful completion of the course the student will be able to:',
      'Knowledge and understanding',
    ]);
  });

  it('écarte une fiche sans occurrence ouverte aux étudiants d’échange', () => {
    const closed = edited('DAT490', (html) => html.replace(/(<h3>Open for exchange students<\/h3>)Yes/g, '$1No'));
    expect(readChalmersCourses([closed])).toEqual([]);
  });

  it('écarte une fiche d’un autre cycle et garde un seul exemplaire par code', () => {
    const other = edited('DAT490', (html) => html.replace('Second-cycle', 'Third-cycle'));
    expect(readChalmersCourses([other])).toEqual([]);
    expect(readChalmersCourses([page('DAT490'), page('DAT490')])).toHaveLength(1);
  });

  it('langue autre que l’anglais, crédits illisibles : « other » et null', () => {
    const swedish = edited('DAT490', (html) =>
      html.replace(/(<h3>Teaching language<\/h3>(?:<!-- -->| )*)English/g, '$1Swedish').replace('7.5 Credits', 'n/a'),
    );
    expect(readChalmersCourses([swedish])[0]).toMatchObject({ language: 'other', credits: null });
  });

  it('refuse une page sans titre ni code', () => {
    expect(() => readChalmersCourses([page('DAT490', Buffer.from('<html><body><main></main></body></html>'))])).toThrow(
      /sans code ni titre/,
    );
  });

  it('le code se retrouve dans le texte de la copie (position de la provenance)', async () => {
    const text = await snapshotText(fixture('DAT151'), 'text/html');
    expect(findCode(text, 'DAT151').length).toBeGreaterThan(0);
  });
});

describe('découverte chalmers-se', () => {
  it('construit les adresses de programme et de plan de cours pour 2026/2027', () => {
    expect(programmeUrl('MPSOF', 2)).toBe(
      'https://www.chalmers.se/en/education/your-studies/find-course-and-programme-syllabi/programme-overview/MPSOF/?acYear=2026/2027&year=2',
    );
    expect(Object.keys(PROGRAMMES)).toContain('TKITE');
  });

  it('lit les codes des cours d’une page de programme, sans doublon (MPSOF, année 1)', () => {
    const codes = programmeCourses(fixture('programme-MPSOF').toString('utf8'));
    expect(codes).toHaveLength(26);
    expect(codes).toContain('DAT490');
  });

  it('écarte les mémoires et projets de fin d’études', () => {
    const html =
      '<a href="/en/x/course-syllabus/DATX05/?acYear=2026/2027">DATX05 Master\'s thesis in Computer science</a>' +
      '<a href="/en/x/course-syllabus/DAT151/?acYear=2026/2027">DAT151 Programming language technology</a>';
    expect(programmeCourses(html)).toEqual(['DAT151']);
  });
});
