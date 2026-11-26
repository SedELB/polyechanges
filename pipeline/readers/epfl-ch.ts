import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';

function clean(text: string): string {
  return text
    .replace(/ /g, ' ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

/** Texte d'un bloc, chaque paragraphe, élément de liste ou <br> sur sa propre ligne. */
function blockText($: cheerio.CheerioAPI, block: cheerio.Cheerio<any>): string {
  const copy = block.clone();
  copy.find('h2').remove();
  copy.find('button').remove();
  copy.find('br').replaceWith('\n');
  copy.find('p, li, div').each((_, el) => {
    $(el).prepend('\n').append('\n');
  });
  return clean(copy.text());
}

/** Contenu de la section du livret dont le titre (h2) est `heading` ; vide si absente. */
function section($: cheerio.CheerioAPI, heading: string): string {
  const h2 = $('.course-details h2')
    .filter((_, el) => clean($(el).text()) === heading)
    .first();
  if (h2.length === 0) return '';
  return blockText($, h2.parent());
}

/** Valeur d'une ligne « <strong>Label:</strong> valeur » du résumé du cours. */
function summaryField($: cheerio.CheerioAPI, label: string): string {
  const p = $('.course-summary p')
    .filter((_, el) => clean($(el).find('strong').first().text()) === label)
    .first();
  const copy = p.clone();
  copy.find('strong').first().remove();
  return clean(copy.text());
}

function languageOf(value: string): Language {
  if (!value) return 'unknown';
  return /\bEnglish\b/.test(value) ? 'en' : 'other';
}

/** Trimestres des plans d'études (« Semester: Fall / Spring »). */
function termsOf($: cheerio.CheerioAPI): HostTerm[] {
  const terms = new Set<HostTerm>();
  $('.study-plans li').each((_, el) => {
    if (clean($(el).find('strong').first().text()) !== 'Semester:') return;
    const value = clean($(el).text());
    if (/\bFall\b|\bAutumn\b/.test(value)) terms.add('fall');
    if (/\bSpring\b/.test(value)) terms.add('spring');
  });
  return (['fall', 'spring'] as const).filter((t) => terms.has(t));
}

/** Deuxième cycle si un plan d'études le place en master et aucun en bachelor. */
function levelOf($: cheerio.CheerioAPI): 'undergrad' | 'grad' {
  const plans = $('.study-plans button span')
    .map((_, el) => clean($(el).text()))
    .get();
  const master = plans.some((p) => /\bMaster\b/.test(p));
  const bachelor = plans.some((p) => /\bBachelor\b/.test(p));
  return master && !bachelor ? 'grad' : 'undergrad';
}

/**
 * Lecteur du livret des cours de l'EPFL (edu.epfl.ch/coursebook/en/<titre>-<code>), rendu côté serveur.
 * Titre = h1 ; code et crédits = première ligne du résumé (« CS-320 / 6 credits » ; « coefficient 3 » des cours
 * propédeutiques n'est pas un nombre de crédits : null) ; langue = « Language: » ; description = « Summary » puis
 * « Content » ; plan = « Learning Outcomes » ; trimestres = « Semester: » des plans d'études ; cycle = « Master semester »
 * seulement. Les adresses viennent du plan du site (voir epfl-ch.discover.ts).
 */
export const readEpflCourses: Reader = (pages) => {
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    const $ = cheerio.load(page.body.toString('utf8'));
    const title = clean($('main h1').first().text()).replace(/\n/g, ' ');
    const first = clean($('.course-summary p').first().text()).replace(/\n/g, ' ');
    const match = first.match(/^([A-Z]{2,6}-[A-Z0-9]{2,6}(?:\([a-z]\))?)\s*\/\s*(.+)$/);
    if (!title || !match) throw new Error(`Page de cours EPFL illisible (« ${first} ») : ${page.url}`);
    const [, code, creditsText] = match;
    if (byCode.has(code)) continue;
    const creditsMatch = creditsText.match(/^(\d+(?:\.\d+)?)\s+credits?$/);
    const credits = creditsMatch ? Number(creditsMatch[1]) : 0;
    const description = [section($, 'Summary'), section($, 'Content')].filter((s) => s !== '').join('\n');
    const outcomes = section($, 'Learning Outcomes');
    byCode.set(code, {
      code,
      title,
      description,
      outline: outcomes || null,
      credits: credits > 0 ? credits : null,
      contactHours: null,
      language: languageOf(summaryField($, 'Language:')),
      terms: termsOf($),
      level: levelOf($),
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('epfl-ch', readEpflCourses);
