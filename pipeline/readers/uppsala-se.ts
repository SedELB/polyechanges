import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';
import { htmlText } from './aalto-fi.js';

type Page = Parameters<Reader>[0][number];

/**
 * Catalogue d'Uppsala universitet (www.uu.se ; robots.txt consulté le 26 nov. 2026 : /en/study/ n'est pas interdit,
 * seules des adresses avec « ?sv.target », « ?state= », « ?contactPage= »… le sont).
 * Page de cours : https://www.uu.se/en/study/course?query=<CODE> (occurrences des semestres ouverts aux inscriptions).
 * Plan de cours : https://www.uu.se/en/study/syllabus?query=<id> (contenu, objectifs, cycle).
 */
export const courseUrl = (code: string): string => `https://www.uu.se/en/study/course?query=${encodeURIComponent(code)}`;
export const syllabusUrl = (id: string): string => `https://www.uu.se/en/study/syllabus?query=${encodeURIComponent(id)}`;

const isCoursePage = (page: Page): boolean => page.url.startsWith('https://www.uu.se/en/study/course?');

/** Semestres lus : « Autumn 2026 » et « Spring 2027 » (année 2026/27, ceux qu'affichaient les pages le 26 nov. 2026). */
const SEMESTER_TERMS: Record<string, HostTerm> = { 'Autumn 2026': 'fall', 'Spring 2027': 'spring' };

interface Instance {
  semester?: string;
  language?: string;
  cancelled?: boolean;
  isExchange?: boolean;
}

export interface ExchangeOffer {
  terms: Set<HostTerm>;
  languages: string[];
}

/** État initial du module des occurrences (`registerInitialState(…, {"semesters": …})`), qui est du JSON. */
function semestersState(html: string): { semesters?: { instances?: Instance[] }[] } | null {
  const m = html.match(/registerInitialState\('[^']*',(\{"semesters":[\s\S]*?\})\);<\/script>/);
  return m ? JSON.parse(m[1]) : null;
}

/** Code d'une page de cours ou de plan : « Course, Bachelor's level, 1DL034 » / « Syllabus, …, 1DL034 ». */
function headerCode($: cheerio.CheerioAPI): string {
  const p = clean($('.education-header p').first().text());
  return p.match(/,\s*([0-9A-Z]{6})$/)?.[1] ?? '';
}

/**
 * Occurrences « For exchange students » (`isExchange`), non annulées, d'un semestre de 2026/27 : trimestres et
 * langues d'enseignement. Un cours sans telle occurrence n'est pas dans le résultat.
 */
export function exchangeOffer(page: Page): { code: string; offer: ExchangeOffer | null } {
  const html = page.body.toString('utf8');
  const code = headerCode(cheerio.load(html));
  if (!code) throw new Error(`Page de cours Uppsala sans code : ${page.url}`);
  const offer: ExchangeOffer = { terms: new Set(), languages: [] };
  for (const semester of semestersState(html)?.semesters ?? []) {
    for (const inst of semester.instances ?? []) {
      const term = SEMESTER_TERMS[inst.semester ?? ''];
      if (!inst.isExchange || inst.cancelled || !term) continue;
      offer.terms.add(term);
      if (inst.language) offer.languages.push(clean(inst.language));
    }
  }
  return { code, offer: offer.terms.size > 0 ? offer : null };
}

/** Adresse du plan de cours en vigueur : premier lien « Syllabus valid from … » de la page de cours. */
export function currentSyllabusUrl(page: Page): string | null {
  const $ = cheerio.load(page.body.toString('utf8'));
  const href = $('a[href^="/en/study/syllabus?query="]').first().attr('href');
  return href ? `https://www.uu.se${href}` : null;
}

const clean = (s: string): string => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Texte d'une section h2 jusqu'au h2 suivant : paragraphes et éléments de liste sur leur ligne. */
function section($: cheerio.CheerioAPI, title: string): string {
  const h2 = $('h2').filter((_, el) => clean($(el).text()) === title).first();
  if (h2.length === 0) return '';
  const html = h2
    .nextUntil('h2')
    .map((_, sib) => $.html(sib))
    .get()
    .join('');
  return htmlText(html)
    .split('\n')
    .map(clean)
    .filter((l) => l.length > 0)
    .join('\n');
}

/** Valeur d'une ligne « <dt>Label</dt><dd>valeur</dd> » de l'en-tête du plan. */
function dd($: cheerio.CheerioAPI, label: string): string {
  const dt = $('dt').filter((_, el) => clean($(el).text()) === label).first();
  return dt.length ? clean(dt.next('dd').text()) : '';
}

const LEVELS: Record<string, 'undergrad' | 'grad'> = { 'First cycle': 'undergrad', 'Second cycle': 'grad' };

/** Projets de fin d'études et projets indépendants : jamais retenus (comme pour KTH, l'EPFL, Chalmers et Lund). */
const isNotACourse = (title: string): boolean => /\b(degree project|thesis|independent project)\b/i.test(title);

function languageOf(languages: string[]): Language {
  if (languages.length === 0) return 'unknown';
  return languages.some((l) => /\bEnglish\b/i.test(l)) ? 'en' : 'other';
}

/**
 * Lecteur d'Uppsala. Une source mêle deux sortes de pages : pages de cours (occurrences ouvertes aux étudiants
 * d'échange, trimestres, langue) et plans de cours en vigueur (titre = h1, crédits = « 5 credits », code, cycle =
 * « Education cycle », description = « Content », plan = « Learning outcomes »). Un cours n'est retenu que si sa page
 * de cours a une occurrence « For exchange students » en 2026/27. La position est celle du plan de cours.
 */
export const readUppsalaCourses: Reader = (pages) => {
  const offers = new Map<string, ExchangeOffer>();
  for (const page of pages.filter(isCoursePage)) {
    const { code, offer } = exchangeOffer(page);
    if (offer) offers.set(code, offer);
  }
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    if (isCoursePage(page)) continue;
    const $ = cheerio.load(page.body.toString('utf8'));
    const title = clean($('h1').first().text());
    const code = dd($, 'Code') || headerCode($);
    if (!code || !title) throw new Error(`Plan de cours Uppsala sans code ni titre : ${page.url}`);
    const offer = offers.get(code);
    const level = LEVELS[dd($, 'Education cycle')];
    if (!offer || !level || isNotACourse(title) || byCode.has(code)) continue;
    const credits = clean($('.education-header-credits').first().text()).match(/^(\d+(?:\.\d+)?) credits?$/)?.[1];
    byCode.set(code, {
      code,
      title,
      description: section($, 'Content'),
      outline: section($, 'Learning outcomes') || null,
      credits: credits ? Number(credits) : null,
      contactHours: null,
      language: languageOf(offer.languages),
      terms: (['fall', 'spring'] as const).filter((t) => offer.terms.has(t)),
      level,
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('uppsala-se', readUppsalaCourses);
