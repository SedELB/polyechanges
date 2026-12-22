import * as cheerio from 'cheerio';
import { type Collecteur, completer, coursLu, net, ouNul, type Page, sourceDe } from './commun.js';
import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import type { CoursLu } from './modele.js';

export const UNIVERSITE = 'korea-kr';

export const PAGES = {
  informatique: 'https://cs.korea.edu/en_cs/under/computer_course.do',
  informatiqueSup: 'https://cs.korea.edu/en_cs/grad/computer_course.do',
  electrique: 'https://ee.korea.ac.kr/eng/academics/courses.html',
} as const;

const TYPES: Readonly<Record<string, string>> = {
  'Academic Foundations': 'Base obligatoire',
  'Major Required': 'Spécialité obligatoire',
  'Major Elective': 'Spécialité au choix',
  'Required courses': 'Obligatoire',
  'Elective courses': 'Au choix',
};

const CODE = /^[A-Z]{3,4}\s?\d{3}[A-Z]?$/;

/**
 * Tableaux des deux départements : « [type] | code | titre | [crédits] | [description] ». Le code situe les autres
 * cellules. « 3(6) » : 3 crédits, 6 heures par semaine, sans dire lesquelles sont en laboratoire.
 */
export function lireKorea(page: Page): CoursLu[] {
  const $ = cheerio.load(page.corps.toString('utf8'));
  const electrique = page.url === PAGES.electrique;
  const sup = page.url === PAGES.informatiqueSup;
  return $('table tr')
    .map((_, tr) => {
      const cellules = $(tr)
        .children('td')
        .map((__, td) => net($(td).text()))
        .get();
      const i = cellules.findIndex((c) => CODE.test(c));
      if (i < 0) return null;
      const code = cellules[i]!.replace(/\s/g, '');
      const titre = cellules[i + 1];
      if (!titre) throw new Error(`Cours sans titre dans ${page.url} : ${code}`);
      const type = i > 0 ? cellules[i - 1]! : '';
      if (type && !TYPES[type]) throw new Error(`Type de cours inconnu « ${type} » (${code})`);
      return coursLu({
        universite: UNIVERSITE,
        departement: electrique ? 'genie-electrique' : 'informatique',
        code,
        niveau: sup ? 'cycles-superieurs' : 'premier-cycle',
        titre,
        description: electrique ? ouNul(cellules[i + 2]) : null,
        credits: electrique ? null : Number(/^\d+(?:\.\d+)?/.exec(cellules[i + 2] ?? '')?.[0] ?? 0) || null,
        type: type ? { original: type, fr: TYPES[type]! } : null,
        source: sourceDe(page),
      });
    })
    .get();
}

/** Listes d'échange : cours d'IA (XAI, CSAI) et des cycles supérieurs en génie électrique (ECE). Pas les maths. */
export function departementDe(code: string): CoursLu['departement'] | null {
  if (/^(XAI|CSAI)/.test(code)) return 'intelligence-artificielle';
  if (/^(KECE|ECE|SEMI)/.test(code)) return 'genie-electrique';
  if (/^(COSE|AAA|DATA)/.test(code)) return 'informatique';
  return null;
}

export const collecterKorea: Collecteur = async (lire) => {
  const lus: CoursLu[] = [];
  for (const url of Object.values(PAGES)) lus.push(...lireKorea(await lire(url)));
  return completer(lus, lireCollecte(`data/mvp/cours-hotes/${UNIVERSITE}.json`), departementDe);
};
