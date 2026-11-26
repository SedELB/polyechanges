import * as cheerio from 'cheerio';
import type { HostCourseInput, HostTerm, Language } from '../../shared/types.js';
import { registerReader, type Reader } from '../collect/readers.js';

function clean(text: string): string {
  return text
    .replace(/ /g, ' ')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

/** Texte d'un bloc, chaque paragraphe, élément de liste ou <br> sur sa propre ligne. */
function blockText($: cheerio.CheerioAPI, block: cheerio.Cheerio<any>): string {
  const copy = block.clone();
  copy.find('br').replaceWith('\n');
  copy.find('p, li, div').each((_, el) => {
    $(el).prepend('\n').append('\n');
  });
  return clean(copy.text());
}

/** Contenu de la section du plan de cours dont le titre (h3) est `heading` ; vide si absente ou « No information inserted ». */
function section($: cheerio.CheerioAPI, heading: string): string {
  const h3 = $('h3')
    .filter((_, el) => clean($(el).text()) === heading)
    .first();
  const text = blockText($, h3.next('.course-section-content-wrapper'));
  return text === 'No information inserted' ? '' : text;
}

/** Valeur d'une ligne de la grille « Information per course offering » (dt/dd). */
function offeringField($: cheerio.CheerioAPI, label: string): string {
  const dt = $('dt')
    .filter((_, el) => clean($(el).text()) === label)
    .first();
  return clean(dt.next('dd').text());
}

/** Trimestres proposés par le sélecteur « Termin » : valeur AAAAN, N = 1 (printemps) ou 2 (automne). */
function termsOf($: cheerio.CheerioAPI): HostTerm[] {
  const terms = new Set<HostTerm>();
  $('input[name="semester"]').each((_, el) => {
    const value = $(el).attr('value') ?? '';
    if (/^\d{4}1$/.test(value)) terms.add('spring');
    else if (/^\d{4}2$/.test(value)) terms.add('fall');
  });
  return (['fall', 'spring'] as const).filter((t) => terms.has(t));
}

function languageOf(value: string): Language {
  if (!value) return 'unknown';
  return /\bEnglish\b/.test(value) ? 'en' : 'other';
}

/**
 * Lecteur des pages « About course » de KTH (www.kth.se/student/kurser/kurs/<code>?l=en), rendues côté serveur.
 * Titre et crédits viennent du h1 (« DD2257 Visualization 7.5 credits ») ; description = « Course contents »,
 * plan = « Intended learning outcomes » ; cycle d'études = « Education cycle » ; langue = « Language of instruction »
 * de l'occurrence affichée ; trimestres = options du sélecteur « Termin ». Les adresses viennent de la recherche de
 * cours de KTH filtrée sur les cours donnés en anglais (voir kth-se.discover.ts).
 */
export const readKthCourses: Reader = (pages) => {
  const byCode = new Map<string, HostCourseInput>();
  for (const page of pages) {
    const $ = cheerio.load(page.body.toString('utf8'));
    const heading = clean($('h1').first().text()).replace(/\n/g, ' ');
    const match = heading.match(/^([A-Z0-9]{5,7})\s+(.+?)\s+(\d+(?:\.\d+)?)\s+credits$/);
    if (!match) throw new Error(`Page de cours KTH illisible (titre « ${heading} ») : ${page.url}`);
    const [, code, title, creditsText] = match;
    if (byCode.has(code)) continue;
    const description = section($, 'Course contents');
    const outcomes = section($, 'Intended learning outcomes');
    const cycle = section($, 'Education cycle');
    const credits = Number(creditsText);
    byCode.set(code, {
      code,
      title,
      description,
      outline: outcomes || null,
      credits: credits > 0 ? credits : null,
      contactHours: null,
      language: languageOf(offeringField($, 'Language of instruction')),
      terms: termsOf($),
      level: /^Second cycle|^Third cycle/.test(cycle) ? 'grad' : 'undergrad',
      sourceUrl: page.url,
    });
  }
  return [...byCode.values()];
};

registerReader('kth-se', readKthCourses);
