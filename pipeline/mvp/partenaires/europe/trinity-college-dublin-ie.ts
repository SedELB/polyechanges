/** Trinity College Dublin : le répertoire des modules pour les étudiants en échange (School of Computer Science and Statistics). */
import * as cheerio from 'cheerio';
import { normalizeText, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.tcd.ie';
const LISTE = `${BASE}/students/orientation/visiting-exchange/module-directory/Computer%20Science%20and%20Statistics.php`;
const PREUVE = `${BASE}/study/international/how-to-apply/entry-requirements.php`;
const HORS = /\bproject\b|internship|dissertation/i;

/** La page mêle UTF-8 et quelques octets Windows-1252 : chaque octet hors UTF-8 est relu seul. */
export function decoder(corps: Buffer): string {
  const octets = /[\xc2-\xdf][\x80-\xbf]|[\xe0-\xef][\x80-\xbf]{2}|[\xf0-\xf4][\x80-\xbf]{3}|[\x80-\xff]/g;
  const latin = new TextDecoder('windows-1252');
  return corps.toString('latin1').replace(octets, (m) => (m.length > 1 ? Buffer.from(m, 'latin1').toString('utf8') : latin.decode(Buffer.from(m, 'latin1'))));
}

export function lireFiche(source: string): CoursLuAsie[] {
  const $ = cheerio.load(source);
  const cours: CoursLuAsie[] = [];
  $('table').each((_, table) => {
    const cellules = $(table).find('td').toArray();
    const entete = /^([A-Z]{3}[0-9][0-9A-Z]{4})\s*[-–:]?\s*(.+)$/.exec(normalizeText($(cellules[0]).find('h2').text()));
    if (!entete) return;
    const suite = $(table).next('table').clone();
    suite.find('h2').remove();
    suite.find('br, p, li, div, strong').after('\n');
    const description = suite
      .text()
      .split('\n')
      .map(normalizeText)
      .filter((l) => l && !/^(course |module )?(description|content)( and learning outcomes)?\s*:?$/i.test(l))
      .join(' ');
    const texte = (i: number): string => normalizeText($(cellules[i]).text());
    const credits = /(\d+(?:\.\d+)?)\s*ECTS/i.exec(texte(1))?.[1];
    cours.push({
      code: entete[1]!,
      titre: entete[2]!,
      credits: credits ? Number(credits) : null,
      heures: texte(5) || null,
      niveau: null,
      description: description || null,
      plan: null,
    });
  });
  return cours.filter((c) => !HORS.test(c.titre));
}

const lecteur: LecteurEurope = {
  universite: 'trinity-college-dublin-ie',
  preuveLangue: { texte: 'Trinity programmes are taught through the medium of English (page des conditions d’admission internationales).', url: PREUVE },
  portee:
    'Répertoire des modules de Computer Science and Statistics offerts aux étudiants en échange (année non indiquée sur la page). ' +
    'Niveau non publié ; les cours de master et ceux des autres écoles manquent.',
  async collecter(lire) {
    const page = await lire(LISTE);
    return lireFiche(decoder(page.corps)).map((c) => ({ ...c, langues: ['en' as const], langueDescription: 'en' as const, url: LISTE, page }));
  },
};

export default lecteur;
