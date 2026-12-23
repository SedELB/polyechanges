/**
 * Université de Linz (JKU) : le « Studienhandbuch » liste les cours de chaque programme ; la fiche publie la langue,
 * les crédits, les heures par semaine et les acquis (compétences, aptitudes, connaissances).
 */
import * as cheerio from 'cheerio';
import { heuresParSemaine, html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://studienhandbuch.jku.at';
/** Masters puis bachelors en intelligence artificielle et en informatique. */
const PROGRAMMES = ['1283', '1281', '1280', '1282'];
const HORS_SUJET = /seminar|practical|thesis|internship|language|german|english|gender|presentation skills/i;

/** Cours magistraux (VL) et intégrés (KV) d'un programme ; les exercices (UE) doublent un VL du même titre. */
export function lireListe(page: string): { titre: string; url: string }[] {
  const $ = cheerio.load(page);
  return $('a[href]').toArray().flatMap((a) => {
    const m = /^(?:VL|KV)\s+(.+)$/.exec(normalizeText($(a).text()));
    const id = /(?:^|\/)(\d{5,})$/.exec($(a).attr('href')!)?.[1];
    return m && id && !HORS_SUJET.test(m[1]!) ? [{ titre: m[1]!, url: `${BASE}/${id}?lang=en` }] : [];
  });
}

export function lireFiche(page: string): Omit<CoursEurope, 'url' | 'page'> | null {
  const $ = cheerio.load(page);
  const code = normalizeText($('span#code').text());
  const ligne = (nom: string): cheerio.Cheerio<any> =>
    $('tr > td:first-child > strong > small').filter((_, e) => normalizeText($(e).text()) === nom).first().closest('td').next('td');
  if (!code || !/English/.test(ligne('Language').text())) return null;

  const entete = $('span#code').closest('th, h1, h2, h3');
  const genre = normalizeText(entete.find('abbr').first().text());
  const titre = normalizeText(entete.clone().find('span#code, abbr').remove().end().text().replace(/[[\]]/g, ''));
  const texte = $('body').text();
  const credits = Number((/([\d.,]+)\s*ECTS/.exec(texte)?.[1] ?? '').replace(',', '.'));
  const hpw = Number((/([\d.,]+)\s*hpw/.exec(texte)?.[1] ?? '').replace(',', '.'));
  const niveau = /\bM\d? - Master/.test(texte) ? 'cycles-superieurs' : /\bB\d? - Bachelor/.test(texte) ? 'premier-cycle' : null;

  const acquis = ligne('Learning Outcomes').find('table').first();
  acquis.find('br').replaceWith(' ');
  acquis.find('li, p, td, div').append(' ');
  const [titres, ...reste] = acquis.find('tr').filter((_, tr) => normalizeText($(tr).text()) !== '').toArray();
  const competences = titres ? normalizeText($(reste[0]).text()) : '';
  const plan = normalizeText(reste.slice(2).map((tr) => $(tr).text()).join(' '));
  const description = competences.length >= 20 ? competences : plan || null;

  return {
    code,
    titre,
    credits: credits > 0 ? credits : null,
    heures: !(hpw > 0) ? null : genre === 'VL' ? heuresParSemaine(hpw, 0, 0) : `${String(hpw).replace('.', ',')} h de cours et d'exercices intégrés par semaine`,
    niveau,
    description,
    plan: competences.length >= 20 && plan ? plan : null,
    langues: ['en'],
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'johannes-kepler-universitat-linz-at',
  preuveLangue: { texte: 'Champ « Language: English » de chaque fiche du Studienhandbuch.', url: `${BASE}/198556?lang=en` },
  portee:
    'Cours en anglais (VL et KV) des programmes de bachelor et de master en intelligence artificielle et en informatique ; les cours donnés en allemand sont écartés.',
  async collecter(lire) {
    const vus = new Map<string, string>();
    for (const id of PROGRAMMES) {
      const page = await lire(`${BASE}/curr/${id}?lang=en`);
      for (const c of lireListe(html(page))) if (!vus.has(c.titre.toLowerCase())) vus.set(c.titre.toLowerCase(), c.url);
    }
    const cours: CoursEurope[] = [];
    for (const url of [...vus.values()].slice(0, 260)) {
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (page && fiche) cours.push({ ...fiche, url, page });
    }
    return cours;
  },
};
export default lecteur;
