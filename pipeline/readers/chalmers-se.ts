import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';
import { htmlText } from './aalto-fi.js';

/**
 * Année universitaire lue : la découverte (chalmers-se.discover.ts) demande les fiches avec `?acYear=2026/2027`.
 * Périodes d'étude : « each semester consists of two study periods » ; Study period 1 et 2 forment l'« AUTUMN TERM
 * 2026 », Study period 3 et 4 le « SPRING TERM 2027 » (https://www.chalmers.se/en/education/your-studies/plan-and-conduct-your-studies/the-academic-year/,
 * copie facts-chalmers-tekniska-hogskola-se/a318562f…, consultée le 26 nov. 2026, lignes 23, 40-47 et 54-61).
 */
export const ACADEMIC_YEAR = '2026/2027';

/** Colonnes du tableau « Credit distribution » : Sp1-Sp2 = automne (fall), Sp3-Sp4 = printemps (spring). Summer et Not Sp : aucun. */
const PERIOD_TERMS: Record<string, HostTerm> = { Sp1: 'fall', Sp2: 'fall', Sp3: 'spring', Sp4: 'spring' };

const clean = (s: string): string =>
  s
    .replace(/­/g, '')
    .replace(/[   ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

type Root = cheerio.CheerioAPI;

/** Valeur d'une ligne de l'aperçu (« Code: DAT151 », « Credits: 7.5 Credits », « Education cycle: Second-cycle »). */
function overview($: Root, label: string): string {
  let value = '';
  $('div').each((_, el) => {
    if (value) return;
    const kids = $(el).children('div');
    if (kids.length !== 2 || $(el).children().length !== 2) return;
    if (clean(kids.first().text()) === `${label}:`) value = clean(kids.last().text());
  });
  return value;
}

/** Texte d'une section h2 (« Content », « Learning outcomes… ») : paragraphes, éléments de liste et <br> sur leur ligne. */
function section($: Root, title: RegExp): string {
  const h2 = $('h2').filter((_, el) => title.test(clean($(el).text()))).first();
  if (h2.length === 0) return '';
  const html = h2
    .nextAll()
    .map((_, sib) => $.html(sib))
    .get()
    .join('');
  return htmlText(html)
    .split('\n')
    .map(clean)
    .filter((l) => l.length > 0)
    .join('\n');
}

interface Round {
  language: string;
  openForExchange: boolean;
  terms: HostTerm[];
}

/** Valeur d'un élément « h3 + texte » de la liste d'une occurrence (« Teaching language English »). */
function roundItem($: Root, round: cheerio.Cheerio<any>, label: string): string {
  const h3 = round.find('li > h3').filter((_, el) => clean($(el).text()) === label).first();
  if (h3.length === 0) return '';
  const li = h3.parent().clone();
  li.children('h3').remove();
  return clean(li.text());
}

/** Occurrences « Course round N » : langue, ouverture aux étudiants d'échange, périodes où des crédits sont donnés. */
function rounds($: Root): Round[] {
  return $('h2')
    .filter((_, el) => /^Course round \d+$/.test(clean($(el).text())))
    .map((_, el) => {
      const round = $(el).parent();
      const headers = round.find('table thead th').map((_, th) => clean($(th).text())).get();
      const terms = new Set<HostTerm>();
      round.find('table tbody tr').each((_, tr) => {
        $(tr)
          .children('td')
          .each((i, td) => {
            const term = PERIOD_TERMS[headers[i] ?? ''];
            if (term && clean($(td).text()) !== '') terms.add(term);
          });
      });
      return {
        language: roundItem($, round, 'Teaching language'),
        openForExchange: /^Yes\b/i.test(roundItem($, round, 'Open for exchange students')),
        terms: (['fall', 'spring'] as const).filter((t) => terms.has(t)),
      };
    })
    .get();
}

const languageOf = (open: Round[]): Language => {
  const stated = open.map((r) => r.language).filter((l) => l !== '');
  if (stated.length === 0) return 'unknown';
  return stated.some((l) => /\bEnglish\b/i.test(l)) ? 'en' : 'other';
};

/** « First-cycle » = premier cycle (bachelor), « Second-cycle » = deuxième cycle (master). */
const LEVELS: Record<string, 'undergrad' | 'grad'> = { 'First-cycle': 'undergrad', 'Second-cycle': 'grad' };

/**
 * Lecteur des plans de cours de Chalmers (« Course syllabus for … », pages rendues côté serveur ; robots.txt de
 * www.chalmers.se : tout permis sauf /sok/ et /en/search/, consulté le 26 nov. 2026).
 * Code, crédits et cycle = aperçu ; description = section « Content » ; plan = « Learning outcomes » ;
 * langue et trimestres = occurrences (« Course round ») ouvertes aux étudiants d'échange (« Open for exchange
 * students: Yes »). Une fiche sans occurrence ouverte aux étudiants d'échange, ou d'un autre cycle, n'est pas retenue.
 */
export const readChalmersCourses: Reader = (pages) => {
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    const $ = cheerio.load(page.body.toString('utf8'));
    const title = clean($('h1').first().text()).replace(/^Course syllabus for\s+/i, '');
    const code = overview($, 'Code');
    if (!code || !title) throw new Error(`Plan de cours Chalmers sans code ni titre : ${page.url}`);
    const level = LEVELS[overview($, 'Education cycle')];
    const open = rounds($).filter((r) => r.openForExchange);
    if (!level || open.length === 0 || byCode.has(code)) continue;
    const credits = overview($, 'Credits').match(/^(\d+(?:\.\d+)?) Credits?$/)?.[1];
    byCode.set(code, {
      code,
      title,
      description: section($, /^Content$/),
      outline: section($, /^Learning outcomes\b/) || null,
      credits: credits ? Number(credits) : null,
      contactHours: null,
      language: languageOf(open),
      terms: (['fall', 'spring'] as const).filter((t) => open.some((r) => r.terms.includes(t))),
      level,
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('chalmers-se', readChalmersCourses);
