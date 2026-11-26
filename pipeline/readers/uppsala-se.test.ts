import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getReader } from '../collect/readers.js';
import { findCode, snapshotText } from '../provenance/snapshotText.js';
import './index.js';
import { courseUrl, currentSyllabusUrl, exchangeOffer, readUppsalaCourses, syllabusUrl } from './uppsala-se.js';
import { PREFIXES, codesFromSitemap } from './uppsala-se.discover.js';

// Fixtures du 26 nov. 2026, réduites (en-tête <head>, menus, images et scripts retirés, sauf l'état des occurrences) :
// pages de cours 1DL034 (printemps 2027), 1DL301 (automne 2026), 1DT096 (aucune occurrence pour étudiants d'échange) ;
// plans de cours 51141 (1DL034, en vigueur depuis l'automne 2025) et 49242 (1DL301).
function fixture(name: string): Buffer {
  return readFileSync(new URL(`./fixtures/uppsala-se-${name}.html`, import.meta.url));
}
const course = (code: string, body: Buffer = fixture(`course-${code}`)) => ({ url: courseUrl(code), body, contentType: 'text/html;charset=UTF-8' });
const syllabus = (id: string, body: Buffer = fixture(`syllabus-${id}`)) => ({ url: syllabusUrl(id), body, contentType: 'text/html;charset=UTF-8' });

describe('lecteur uppsala-se', () => {
  it('est enregistré sous le nom uppsala-se', () => {
    expect(getReader('uppsala-se')).toBe(readUppsalaCourses);
  });

  it('lit un cours de premier cycle ouvert aux étudiants d’échange au printemps (1DL034)', () => {
    const [c] = readUppsalaCourses([course('1DL034'), syllabus('51141')]);
    expect(c).toMatchObject({
      code: '1DL034',
      title: 'Introduction to Machine Learning',
      credits: 5,
      contactHours: null,
      language: 'en',
      terms: ['spring'],
      level: 'undergrad',
      sourceUrl: 'https://www.uu.se/en/study/syllabus?query=51141',
    });
    expect(c.description).toMatch(/^This is a practical introduction to machine learning/);
    expect(c.outline?.split('\n')).toEqual([
      'On completion of the course, the student should be able to:',
      'explain and compare basic machine learning methods;',
      'use machine learning software in practical applications;',
      'evaluate the applicability of the studied methods;',
      'analyse the social and ethical consequences of machine learning in specific applications.',
    ]);
  });

  it('lit l’automne (1DL301) et associe chaque plan à sa page de cours par le code', () => {
    const courses = readUppsalaCourses([course('1DL034'), course('1DL301'), syllabus('49242'), syllabus('51141')]);
    expect(courses.map((c) => [c.code, c.terms])).toEqual([
      ['1DL301', ['fall']],
      ['1DL034', ['spring']],
    ]);
  });

  it('écarte un cours sans occurrence pour étudiants d’échange, ou sans page de cours', () => {
    expect(exchangeOffer(course('1DT096'))).toEqual({ code: '1DT096', offer: null });
    expect(readUppsalaCourses([syllabus('51141')])).toEqual([]);
  });

  it('ignore les occurrences annulées et hors 2026/27 ; langue autre ou inconnue', () => {
    const html = fixture('course-1DL034').toString('utf8');
    const cancelled = Buffer.from(html.replace(/"cancelled":false(,"[^"]*":[^,]*)*?,"isExchange":true/g, (s) => s.replace('"cancelled":false', '"cancelled":true')));
    expect(exchangeOffer(course('1DL034', cancelled)).offer).toBeNull();
    const later = Buffer.from(html.replaceAll('"semester":"Spring 2027"', '"semester":"Spring 2028"'));
    expect(exchangeOffer(course('1DL034', later)).offer).toBeNull();
    const swedish = Buffer.from(html.replaceAll('"language":"English"', '"language":"Swedish"'));
    expect(readUppsalaCourses([course('1DL034', swedish), syllabus('51141')])[0].language).toBe('other');
    const none = Buffer.from(html.replaceAll('"language":"English",', ''));
    expect(readUppsalaCourses([course('1DL034', none), syllabus('51141')])[0].language).toBe('unknown');
  });

  it('écarte les projets de fin d’études', () => {
    const html = fixture('syllabus-51141').toString('utf8').replace('Introduction to Machine Learning<', 'Degree Project in Computer Science<');
    expect(readUppsalaCourses([course('1DL034'), syllabus('51141', Buffer.from(html))])).toEqual([]);
  });

  it('refuse un plan sans titre ni code', () => {
    expect(() => readUppsalaCourses([course('1DL034'), syllabus('1', Buffer.from('<html><body></body></html>'))])).toThrow(/sans code ni titre/);
  });

  it('trouve le plan de cours en vigueur sur la page de cours', () => {
    expect(currentSyllabusUrl(course('1DL034'))).toBe('https://www.uu.se/en/study/syllabus?query=51141');
    expect(currentSyllabusUrl(course('1DL301'))).toBe('https://www.uu.se/en/study/syllabus?query=49242');
  });

  it('le code se retrouve dans le texte de la copie (position de la provenance)', async () => {
    const text = await snapshotText(fixture('syllabus-51141'), 'text/html');
    expect(findCode(text, '1DL034').length).toBeGreaterThan(0);
  });
});

describe('découverte uppsala-se', () => {
  it('garde les codes des préfixes retenus, une fois chacun, triés', () => {
    const xml = [
      '<url><loc>https://www.uu.se/en/study/course?query=1DT096</loc></url>',
      '<url><loc>https://www.uu.se/en/study/course?query=1DL034</loc></url>',
      '<url><loc>https://www.uu.se/utbildning/kurs?query=1DL034</loc></url>',
      '<url><loc>https://www.uu.se/en/study/course?query=1FA034</loc></url>',
      '<url><loc>https://www.uu.se/en/study/course?query=1DL034</loc></url>',
    ].join('\n');
    expect(codesFromSitemap([xml])).toEqual(['1DL034', '1DT096']);
    expect(PREFIXES).toEqual(['1DL', '1DT', '1TD', '1MD']);
  });
});
