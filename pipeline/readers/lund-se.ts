import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';
import { htmlText } from './aalto-fi.js';

type Page = Parameters<Reader>[0][number];

/** Année universitaire lue (identifiant de l'API LOT de LTH : « 26_27 » = 2026/27, `current: true` le 26 nov. 2026). */
export const ACADEMIC_YEAR_ID = '26_27';

/** API publique du catalogue LOT de LTH (pas de robots.txt sur api.lth.lu.se, 404 le 26 nov. 2026 ; sans connexion). */
export const API_BASE = 'https://api.lth.lu.se/lot';

/** Liste des cours d'un programme pour l'année lue (JSON : un élément par cours et par orientation). */
export const programmeApiUrl = (programme: string): string =>
  `${API_BASE}/courses?programmeCode=${encodeURIComponent(programme)}&academicYearId=${ACADEMIC_YEAR_ID}`;

/** Plan de cours anglais, page statique de kurser.lth.se (robots.txt : « Allow: / », seul /lot-old/ interdit). */
export const syllabusUrl = (code: string): string => `https://kurser.lth.se/kursplaner/${ACADEMIC_YEAR_ID}-en/${code}.html`;

/**
 * Périodes d'étude : « Study period 1 and 2 is in the autumn, 3 and 4 in the spring » (texte de la page « Courses
 * Suitable for Incoming Exchange Students » de https://kurser.lth.se/lot/, consulté le 26 nov. 2026).
 * `timePlans[].studyPeriods` a quatre cases (périodes 1 à 4) ; une case non nulle = enseignement dans cette période.
 */
const PERIOD_TERMS: readonly HostTerm[] = ['fall', 'fall', 'spring', 'spring'];

interface ProgrammeEntry {
  courseCode?: string;
  type?: string;
  suitableForeignStudents?: boolean;
  timePlans?: { studyPeriods?: (object | null)[] }[];
}

interface ExchangeInfo {
  /** Vrai seulement si toutes les lignes du cours le disent « suitable for incoming exchange students ». */
  suitable: boolean;
  terms: Set<HostTerm>;
}

const isProgrammeList = (page: Page): boolean => page.url.startsWith(`${API_BASE}/courses?`);

/** Projets de fin d'études : jamais retenus (comme pour KTH, l'EPFL et Chalmers). */
const EXCLUDED_TYPES = new Set(['degree_project']);

/** Ouverture aux étudiants d'échange et trimestres de chaque cours, lus dans les listes de programmes. */
export function exchangeInfo(pages: Page[]): Map<string, ExchangeInfo> {
  const byCode = new Map<string, ExchangeInfo>();
  for (const page of pages.filter(isProgrammeList)) {
    const entries = JSON.parse(page.body.toString('utf8')) as ProgrammeEntry[];
    if (!Array.isArray(entries)) throw new Error(`Liste de programme LTH illisible : ${page.url}`);
    for (const entry of entries) {
      if (!entry.courseCode) continue;
      const info = byCode.get(entry.courseCode) ?? { suitable: true, terms: new Set<HostTerm>() };
      info.suitable &&= entry.suitableForeignStudents === true && !EXCLUDED_TYPES.has(entry.type ?? '');
      for (const plan of entry.timePlans ?? []) {
        (plan.studyPeriods ?? []).forEach((period, i) => {
          if (period && PERIOD_TERMS[i]) info.terms.add(PERIOD_TERMS[i]);
        });
      }
      byCode.set(entry.courseCode, info);
    }
  }
  return byCode;
}

const clean = (s: string): string => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

type Root = cheerio.CheerioAPI;

/** Valeur d'une ligne « <span class="bold">Label: </span>valeur » de l'en-tête du plan. */
function field($: Root, label: string): string {
  const span = $('span.bold').filter((_, el) => clean($(el).text()) === `${label}:`).first();
  if (span.length === 0) return '';
  let value = '';
  for (let node = span[0].next; node; node = node.next) {
    if (node.type === 'tag' && (node.name === 'br' || node.name === 'span')) break;
    value += $(node).text();
  }
  return clean(value);
}

/** Texte d'une section h2 jusqu'au h2 suivant : paragraphes et éléments de liste sur leur ligne. */
function section($: Root, title: string): string {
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

/** « G1 » / « G2 » = premier cycle (First Cycle), « A » = deuxième cycle (Second Cycle). */
const LEVELS: Record<string, 'undergrad' | 'grad'> = { G1: 'undergrad', G2: 'undergrad', A: 'grad' };

/**
 * « The course will be given in English » = anglais ; « … in English on demand » aussi (le cours est donné en
 * anglais quand des étudiants le demandent) ; autre langue écrite = autre ; rien = inconnue.
 */
function languageOf(text: string): Language {
  if (text === '') return 'unknown';
  return /\bin English\b/i.test(text) ? 'en' : 'other';
}

/**
 * Lecteur des plans de cours de LTH (faculté de génie de Lunds universitet). Une source mêle deux sortes de pages :
 * les listes de programmes de l'API LOT (JSON) et les plans de cours anglais de kurser.lth.se (HTML statique).
 * Plan de cours : titre = h1, code, crédits et cycle = « EDAN40, 7.5 credits, A (Second Cycle) », langue =
 * « Language of instruction », description = « Aim » + « Contents », plan = « Learning outcomes ».
 * Listes de programmes : un cours n'est retenu que si toutes ses lignes le disent ouvert aux étudiants d'échange
 * (`suitableForeignStudents`) et qu'il n'est pas un projet de fin d'études ; trimestres = périodes d'étude.
 * La position de chaque cours est celle de son plan de cours (`sourceUrl`).
 */
export const readLundCourses: Reader = (pages) => {
  const info = exchangeInfo(pages);
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    if (isProgrammeList(page)) continue;
    const $ = cheerio.load(page.body.toString('utf8'));
    const h1 = $('h1').first().clone();
    h1.find('span').remove();
    const title = clean(h1.text());
    const head = clean($('h2').first().text()).match(/^([A-Z0-9]+), (\d+(?:\.\d+)?) credits, (G1|G2|A)\b/);
    if (!head || !title) throw new Error(`Plan de cours LTH sans code ni titre : ${page.url}`);
    const [, code, credits, cycle] = head;
    const exchange = info.get(code);
    if (!exchange?.suitable || byCode.has(code)) continue;
    const description = [section($, 'Aim'), section($, 'Contents')].filter((s) => s !== '').join('\n');
    byCode.set(code, {
      code,
      title,
      description,
      outline: section($, 'Learning outcomes') || null,
      credits: Number(credits),
      contactHours: null,
      language: languageOf(field($, 'Language of instruction')),
      terms: (['fall', 'spring'] as const).filter((t) => exchange.terms.has(t)),
      level: LEVELS[cycle],
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('lund-se', readLundCourses);
