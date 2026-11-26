import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';

/**
 * Année universitaire lue : celle de la période de programme `aalto-LV-76` de Sisu
 * (https://sisu.aalto.fi/kori/api/curriculum-periods?universityOrgId=aalto-university-root-id,
 * consulté le 26 nov. 2026 : nom « 2026-2027 », du 2026-08-01 au 2027-08-01). La découverte (aalto-fi.discover.ts)
 * cherche les cours de cette même période.
 */
export const ACADEMIC_YEAR = '2026-2027';
export const CURRICULUM_PERIOD_ID = 'aalto-LV-76';

/** Texte d'un fragment HTML de Sisu, chaque paragraphe, élément de liste ou <br> sur sa propre ligne. */
export function htmlText(html: string | null | undefined): string {
  if (!html) return '';
  const $ = cheerio.load(`<div id="root">${html}</div>`);
  const root = $('#root');
  root.find('br').replaceWith('\n');
  root.find('p, li, div, h1, h2, h3, h4').each((_, el) => {
    $(el).prepend('\n').append('\n');
  });
  return root
    .text()
    .replace(/ /g, ' ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

type Localized = Record<string, string | null | undefined> | null | undefined;

interface SisuCourseUnit {
  code?: string;
  name?: Localized;
  credits?: { min?: number | null; max?: number | null } | null;
  content?: Localized;
  outcomes?: Localized;
  additional?: Localized;
  studyLevel?: string | null;
  possibleAttainmentLanguages?: string[] | null;
}

const en = (value: Localized): string => (value && typeof value.en === 'string' ? value.en : '');

/** Lignes de « Additional information » qui parlent de l'année lue (« 2026-2027 Autumn I - II, language of instruction: English »). */
function yearLines(unit: SisuCourseUnit): string[] {
  return htmlText(en(unit.additional))
    .split('\n')
    .filter((line) => line.includes(ACADEMIC_YEAR));
}

/** Automne (Autumn, périodes I-II) = fall ; printemps (Spring, périodes III-V) = spring. « No teaching » : aucun. */
function termsOf(lines: string[]): HostTerm[] {
  const terms = new Set<HostTerm>();
  for (const line of lines) {
    if (/\bAutumn\b/i.test(line)) terms.add('fall');
    if (/\bSpring\b/i.test(line)) terms.add('spring');
  }
  return (['fall', 'spring'] as const).filter((t) => terms.has(t));
}

/** Langue d'enseignement de l'année lue si elle est écrite, sinon langues d'évaluation possibles du cours. */
function languageOf(unit: SisuCourseUnit, lines: string[]): Language {
  const stated = lines
    .map((line) => line.match(/language of instruction:\s*([^.;]+)/i)?.[1] ?? '')
    .filter((s) => s !== '');
  if (stated.length > 0) return stated.some((s) => /\bEnglish\b/i.test(s)) ? 'en' : 'other';
  const urns = unit.possibleAttainmentLanguages ?? [];
  if (urns.length === 0) return 'unknown';
  return urns.includes('urn:code:language:en') ? 'en' : 'other';
}

/** Niveaux de Sisu : basic-studies et intermediate-studies = bachelor ; advanced-studies = master. */
const LEVELS: Record<string, 'undergrad' | 'grad'> = {
  'urn:code:study-level:basic-studies': 'undergrad',
  'urn:code:study-level:intermediate-studies': 'undergrad',
  'urn:code:study-level:advanced-studies': 'grad',
};

/**
 * Lecteur des fiches de cours d'Aalto dans Sisu, par son API publique en JSON
 * (https://sisu.aalto.fi/kori/api/course-units/<id> ; sisu.aalto.fi n'a pas de robots.txt, 404 le 26 nov. 2026).
 * Titre = name.en ; crédits = credits.min quand min = max (sinon inconnu) ; description = content.en ;
 * plan = outcomes.en ; trimestres et langue = lignes de additional.en sur l'année lue ; cycle = studyLevel.
 * Une fiche sans niveau bachelor ou master (études doctorales, autres études) n'est pas retenue.
 */
export const readAaltoCourses: Reader = (pages) => {
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    let unit: SisuCourseUnit;
    try {
      unit = JSON.parse(page.body.toString('utf8')) as SisuCourseUnit;
    } catch {
      throw new Error(`Fiche Sisu illisible (JSON invalide) : ${page.url}`);
    }
    const code = unit.code?.trim() ?? '';
    const title = htmlText(en(unit.name)).replace(/\n/g, ' ');
    if (!code || !title) throw new Error(`Fiche Sisu sans code ni titre : ${page.url}`);
    const level = LEVELS[unit.studyLevel ?? ''];
    if (!level || byCode.has(code)) continue;
    const min = unit.credits?.min ?? null;
    const max = unit.credits?.max ?? null;
    const lines = yearLines(unit);
    byCode.set(code, {
      code,
      title,
      description: htmlText(en(unit.content)),
      outline: htmlText(en(unit.outcomes)) || null,
      credits: min !== null && min > 0 && min === max ? min : null,
      contactHours: null,
      language: languageOf(unit, lines),
      terms: termsOf(lines),
      level,
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('aalto-fi', readAaltoCourses);
