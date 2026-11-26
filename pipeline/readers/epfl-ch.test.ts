import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import './index.js';
import { readEpflCourses } from './epfl-ch.js';
import { courseUrlsFromSitemap, isNotACourse } from './epfl-ch.discover.js';

const URLS: Record<string, string> = {
  'CS-320': 'https://edu.epfl.ch/coursebook/en/computer-language-processing-CS-320',
  'CS-420': 'https://edu.epfl.ch/coursebook/en/advanced-compiler-construction-CS-420',
  'EE-111': 'https://edu.epfl.ch/coursebook/en/circuits-and-systems-EE-111',
};
function page(code: string) {
  return {
    url: URLS[code],
    body: readFileSync(new URL(`./fixtures/epfl-ch-${code}.html`, import.meta.url)),
    contentType: 'text/html; charset=utf-8',
  };
}

describe('lecteur epfl-ch', () => {
  it('est enregistré sous le nom epfl-ch', () => {
    expect(getReader('epfl-ch')).toBe(readEpflCourses);
  });

  it('lit tous les champs d’un cours de bachelor (CS-320)', () => {
    const [course] = readEpflCourses([page('CS-320')]);
    expect(course).toMatchObject({
      code: 'CS-320',
      title: 'Computer language processing',
      credits: 6,
      contactHours: null,
      language: 'en',
      terms: ['spring'],
      level: 'undergrad',
      sourceUrl: URLS['CS-320'],
    });
    expect(course.description).toMatch(/^We teach the fundamental aspects of provably correct analysis/);
    expect(course.description).toMatch(/\n3\. Lexical analysis\n/);
    expect(course.description).not.toMatch(/Show more|Summary|Content/);
    expect(course.outline).toMatch(/^By the end of the course, the student must be able to:\nDesign a programming language\n/);
  });

  it('classe en deuxième cycle un cours placé seulement en master (CS-420)', () => {
    const [course] = readEpflCourses([page('CS-420')]);
    expect(course).toMatchObject({ code: 'CS-420', title: 'Advanced compiler construction', credits: 6, level: 'grad', terms: ['spring'] });
  });

  it('cours en français noté en coefficient : langue autre, crédits inconnus (EE-111)', () => {
    const [course] = readEpflCourses([page('EE-111')]);
    expect(course).toMatchObject({ code: 'EE-111', credits: null, language: 'other', level: 'undergrad' });
  });

  it('ne garde qu’un exemplaire d’un code lu deux fois', () => {
    expect(readEpflCourses([page('CS-320'), page('EE-111'), page('CS-320')]).map((c) => c.code)).toEqual(['CS-320', 'EE-111']);
  });

  it('refuse une page sans résumé de cours', () => {
    expect(() =>
      readEpflCourses([{ url: URLS['CS-320'], body: Buffer.from('<main><h1>Not found</h1></main>'), contentType: 'text/html' }]),
    ).toThrow(/illisible/);
  });
});

describe('découverte epfl-ch', () => {
  it('retient les pages anglaises des sections CS, COM et EE, triées et sans doublon', () => {
    const xml = `<urlset>
      <url><loc>https://edu.epfl.ch/coursebook/en/computer-language-processing-CS-320</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/fr/computer-language-processing-CS-320</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/chemical-biology-CH-313</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/circuits-and-systems-EE-111</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/applied-data-analysis-CS-401</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/computer-language-processing-CS-320</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/information-theory-COM-404</loc></url>
      <url><loc>https://edu.epfl.ch/coursebook/en/discrete-mathematics-MATH-260</loc></url>
    </urlset>`;
    expect(courseUrlsFromSitemap(xml)).toEqual([
      'https://edu.epfl.ch/coursebook/en/applied-data-analysis-CS-401',
      'https://edu.epfl.ch/coursebook/en/circuits-and-systems-EE-111',
      'https://edu.epfl.ch/coursebook/en/computer-language-processing-CS-320',
      'https://edu.epfl.ch/coursebook/en/information-theory-COM-404',
    ]);
  });

  it('écarte les projets de master, stages, projets de recherche et projets de semestre', () => {
    const base = 'https://edu.epfl.ch/coursebook/en/';
    for (const slug of [
      'master-project-in-computer-science-CS-599',
      'internship-credited-with-master-project-master-in-cybersecurity-CS-594',
      'engineering-internship-credited-with-master-project-master-in-communication-systems-COM-597',
      'research-project-in-electrical-engineering-EE-573',
      'optional-research-project-in-data-science-COM-508',
      'semester-research-project-in-data-science-COM-412',
      'project-fall-CS-698',
      'project-in-electrical-engineering-EE-399',
    ]) {
      expect(isNotACourse(base + slug), slug).toBe(true);
    }
    for (const slug of [
      'interactive-theorem-proving-project-CS-642',
      'transdisciplinary-project-EE-493',
      'software-project-management-CS-401',
      'computer-language-processing-CS-320',
    ]) {
      expect(isNotACourse(base + slug), slug).toBe(false);
    }
    const xml = `<urlset><url><loc>${base}master-project-in-computer-science-CS-599</loc></url>
      <url><loc>${base}computer-language-processing-CS-320</loc></url></urlset>`;
    expect(courseUrlsFromSitemap(xml)).toEqual([base + 'computer-language-processing-CS-320']);
  });

  it('refuse un plan du site sans cours retenu', () => {
    expect(() => courseUrlsFromSitemap('<urlset></urlset>')).toThrow(/illisible/);
  });
});
