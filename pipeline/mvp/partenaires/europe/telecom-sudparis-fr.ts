/**
 * Télécom SudParis : les pages des Masters of Science donnent, par année, la langue et des tableaux (code, titre, ECTS).
 * Les fiches de enseignements.telecom-sudparis.eu exigent un témoin de session : elles ne sont pas lues.
 */
import * as cheerio from 'cheerio';
import { html, normalizeText, type LangueCours, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.telecom-sudparis.eu/en/formation';
const PAGES = ['computer-science-for-networks', 'data-analysis-pattern-classification', 'electrical-and-optical-engineering'];
const CODE = /^([A-Z]{3}\s?\d{4}|SLR\w+|INF\d{3})$/;
/** Langue, sciences humaines, projets et séminaires d'entreprise. */
const HORS = /^(FRE|HUM|ENG)|internship|thesis|project|projet|french/i;

export function lireMaster(page: string, hors = HORS): (CoursLuAsie & { langues: LangueCours[] })[] {
  const $ = cheerio.load(page);
  let langue: LangueCours | null = null;
  const cours: (CoursLuAsie & { langues: LangueCours[] })[] = [];
  $('p, tr').each((_, e) => {
    if (e.tagName === 'p') {
      const l = /Language of instruction\s*:\s*(English|French)/i.exec(normalizeText($(e).text()))?.[1];
      if (l) langue = /english/i.test(l) ? 'en' : 'fr';
      return;
    }
    if (!langue) return;
    const cellules = $(e).children('td').toArray().map((c) => normalizeText($(c).text()));
    const code = cellules.find((c) => CODE.test(c));
    const credits = cellules.find((c) => /^\d+([.,]\d+)?$/.test(c));
    // Les titres en deux langues sont publiés « français / anglais ».
    const titre = cellules.find((c) => c !== code && c !== credits && c)?.split(/(?<=^[^(]*)\s?\/ /).at(-1)?.trim();
    if (!code || !titre || hors.test(code) || hors.test(titre)) return;
    cours.push({
      code,
      titre,
      credits: credits ? Number(credits.replace(',', '.')) : null,
      heures: null,
      niveau: 'cycles-superieurs',
      description: null,
      plan: null,
      langues: [langue],
    });
  });
  return cours;
}

const lecteur: LecteurEurope = {
  universite: 'telecom-sudparis-fr',
  preuveLangue: { texte: 'Rubrique « Language of instruction » de chaque année des Masters of Science', url: `${BASE}/masters-of-science/` },
  portee:
    'Titres, codes et ECTS de trois Masters of Science, sans description : les fiches de cours (enseignements.telecom-sudparis.eu) ' +
    'redirigent sur elles-mêmes sans témoin de session et ne sont pas lues.',
  async collecter(lire) {
    const cours = [];
    for (const nom of PAGES) {
      const url = `${BASE}/master-of-science-${nom}/`;
      const page = await lire(url);
      cours.push(...lireMaster(html(page)).map((c) => ({ ...c, langueDescription: 'en' as const, url, page })));
    }
    return cours;
  },
};

export default lecteur;
