/** EURECOM : la page des cours techniques donne la liste, une fiche par cours, la page des échanges donne les ECTS. */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.eurecom.fr';
const LISTE = `${BASE}/en/teaching/engineering-studies/courses/technical-courses`;
const ECHANGE = `${BASE}/en/teaching/engineering-studies-exchange-students/cursus-6-12-month/cursus-6-12-month`;
const FAQ = `${BASE}/en/faq`;
/** Projets et sensibilisation à la recherche. */
const HORS = /^\/en\/course\/(proj|resproj|aware|addlang)/;

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href^="/en/course/"]').toArray().map((a) => $(a).attr('href')!);
  return [...new Set(liens)].filter((l) => !HORS.test(l)).sort();
}

/** ECTS par code, tels que publiés au cursus des étudiants en échange. */
export function lireCredits(page: string): Map<string, number> {
  const $ = cheerio.load(page);
  const credits = new Map<string, number>();
  $('a[href^="/en/course/"]').each((_, a) => {
    const cellules = $(a).closest('tr').children('td').toArray().map((c) => normalizeText($(c).text()));
    const n = Number(cellules.find((t) => /^\d+\.\d\d$/.test(t)));
    if (n > 0) credits.set(normalizeText($(a).text()), n);
  });
  return credits;
}

export function lireFiche(page: string): Omit<CoursLuAsie, 'credits'> | null {
  const $ = cheerio.load(page);
  const code = normalizeText($('.field--name-field-code').first().text());
  const titre = normalizeText($('h1.page-header').first().text());
  if (!code || !titre) return null;
  $('p, li, div, ul, ol, tr, td, h2, h3, h4, h5, br').after('\n');
  /** Tout ce qui suit est l'organisation du cours : méthodes, règlement, examen, répartition des heures. */
  const fins = /^(teaching (and|&) learning methods|(course|attendance) polic|evaluation\b|grading\b|assessment\s*:|duration\b|organi[sz]ation$|lectures, exercises|laboratory sessions, project|online tools|course (calendar|schedule))/i;
  /** Lignes d'une rubrique, sans cette fin. */
  const rubrique = (nom: string): string[] => {
    const texte = $(`.field--name-field-${nom} > .field--item`).text();
    const lignes = texte.replace(/https?:\/\/\S+/g, '').split('\n').map(normalizeText).filter((l) => l && !/^(abstract|description)\s*:?$/i.test(l));
    const fin = lignes.findIndex((l) => fins.test(l));
    return fin < 0 ? lignes : lignes.slice(0, fin);
  };
  const organisation = /^(nb\.? ?hours|number of hours|bibliography)|attendance .*mandatory|mandatory presence|lab reports? .*mandatory|% of the final grade/i;
  const lignes = rubrique('description');
  const toutes = $('.field--name-field-description').text().split('\n').map(normalizeText);
  const heuresPubliees = toutes.find((l) => /^(nb\.? ?hours|number of hours)/i.test(l)) ?? null;
  /** « Nb hours: 42.00 » s'écrit « 42 h au total » ; une phrase plus longue reste telle que publiée. */
  const total = /^nb hours\s*:\s*(\d+)[.,]00$/i.exec(heuresPubliees ?? '')?.[1];
  const heures = total ? `${total} h au total` : heuresPubliees;
  /** Certaines fiches répètent le nom de la rubrique au début du texte. */
  const texteDe = (l: string[]): string => normalizeText(l.filter((x) => !organisation.test(x)).join(' ')).replace(/^(abstract|description)\s+/i, '');
  const resume = texteDe(rubrique('abstract'));
  const plan = texteDe(lignes);
  return {
    code,
    titre,
    heures,
    niveau: 'cycles-superieurs',
    description: resume || plan || null,
    plan: resume && plan ? plan : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'eurecom-fr',
  preuveLangue: { texte: 'Since all programs at EURECOM are totally taught in English, no prior French knowledge is needed', url: FAQ },
  portee:
    'Cours techniques de 2025-2026 (automne et printemps), sans les projets ; niveau master d’après les diplômes offerts. ' +
    'Crédits seulement pour les cours du cursus des étudiants en échange.',
  async collecter(lire) {
    const credits = lireCredits(html(await lire(ECHANGE)));
    const liens = lireListe(html(await lire(LISTE)));
    const cours = [];
    for (const lien of liens) {
      const url = `${BASE}${lien}`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche) continue;
      cours.push({ ...fiche, credits: credits.get(fiche.code) ?? null, langues: ['en' as const], langueDescription: 'en' as const, url, page });
    }
    return cours;
  },
};

export default lecteur;
