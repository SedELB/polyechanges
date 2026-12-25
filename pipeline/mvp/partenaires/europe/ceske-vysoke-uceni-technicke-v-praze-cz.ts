/** ČVUT (Prague), « Bílá kniha » 2026-2027 : la liste des cours d'une faculté publie la langue, la fiche le contenu. */
import * as cheerio from 'cheerio';
import { heuresParSemaine, html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://bilakniha.cvut.cz/en/';
/** FIT : programmes en anglais (BIE, NIE). FEL : départements de cybernétique, d'informatique et de commande. */
const FACULTES = [
  { liste: 'f8-predmety.html', codes: /^(BIE|NIE)-/ },
  { liste: 'f3-predmety.html', codes: /^(BE4M3[3568]|BE4B3[36]|BE5B3[35])/ },
];
const HORS_SUJET =
  /thesis|project|internship|seminar|language|physical|training course|sports|history|documentation|diploma|academic writing|preparatory|indie games|graphic content|law and/i;

/** Liens vers les cours donnés en anglais d'une liste de faculté. */
export function lireListe(page: string, codes: RegExp): { code: string; titre: string; lien: string }[] {
  const $ = cheerio.load(page);
  return $('tr').toArray().flatMap((tr) => {
    const td = $(tr).children('td');
    const [code, titre] = [normalizeText(td.eq(0).text()), normalizeText(td.eq(1).text())];
    const lien = td.eq(1).find('a').attr('href');
    if (!lien || !codes.test(code) || !normalizeText(td.eq(4).text()).includes('English') || HORS_SUJET.test(titre)) return [];
    return [{ code, titre, lien }];
  });
}

export function lireFiche(page: string): Omit<CoursEurope, 'url' | 'page' | 'langues'> | null {
  const $ = cheerio.load(page);
  const cases = $('table.info tr').eq(1).children('td');
  const code = normalizeText(cases.eq(0).text());
  if (!code || !normalizeText(cases.eq(4).text()).includes('English')) return null;
  const rubrique = (nom: RegExp): string => {
    const dd = $('dt').filter((_, e) => nom.test(normalizeText($(e).text()))).next('dd');
    dd.find('br, p, li').append(' ');
    // Une phrase qui désigne un enseignant par son titre part en entier.
    const phrases = normalizeText(dd.text().replace(/\S+@\S+/g, '')).split(/(?<=[.!?])(?<!\b(?:[Pp]rof|Dr)\.)\s+/);
    return phrases.filter((p) => !/\b([Pp]rof(essor|\.)?|Dr\.)\s*\p{Lu}/u.test(p)).join(' ');
  };
  // « 2 lecture - teaching hours per week, 1 practical classes - teaching hours per week »
  const charge = cases.eq(3).attr('title') ?? '';
  const h = (genre: RegExp): number => Number(new RegExp(`(\\d+) (?:${genre.source})[^,]*per week`, 'i').exec(charge)?.[1] ?? 0);
  const synopsis = rubrique(/^Synopsis/);
  const plan = [rubrique(/^Syllabus of lectures/), rubrique(/^Syllabus of tutorials/), rubrique(/^Study Objective/)].filter(Boolean).join(' ');
  const credits = Number(normalizeText(cases.eq(2).text()));
  return {
    code,
    titre: normalizeText($('h1').first().text()),
    credits: credits > 0 ? credits : null,
    heures: heuresParSemaine(h(/lecture/), h(/practical|seminar/), h(/laborator|lab/)),
    niveau: /^(BIE|BE\d?B)/.test(code) ? 'premier-cycle' : /^(NIE|BE\d?M)/.test(code) ? 'cycles-superieurs' : null,
    description: synopsis.length >= 20 ? synopsis : plan || null,
    plan: synopsis.length >= 20 && plan ? plan : null,
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'ceske-vysoke-uceni-technicke-v-praze-cz',
  preuveLangue: {
    texte: 'Colonne « Language » de la liste des cours de la faculté et de chaque fiche : « English ».',
    url: `${BASE}f8-predmety.html`,
  },
  portee:
    "Plans d'études 2026-2027 : cours en anglais de la FIT (BIE, NIE) et de la FEL (informatique, cybernétique, commande) ; les autres facultés ne sont pas lues.",
  async collecter(lire) {
    const vus = new Set<string>();
    const cours: CoursEurope[] = [];
    for (const { liste, codes } of FACULTES) {
      for (const c of lireListe(html(await lire(BASE + liste)), codes)) {
        // Un même cours reparaît sous un code daté (« .21 », « .26 ») : le premier titre lu suffit.
        if (vus.has(c.titre) || cours.length >= 200) continue;
        vus.add(c.titre);
        const url = BASE + c.lien;
        const page = await lireOuRien(lire, url);
        const fiche = page && lireFiche(html(page));
        if (page && fiche) cours.push({ ...fiche, langues: ['en'], url, page });
      }
    }
    return cours;
  },
};
export default lecteur;
