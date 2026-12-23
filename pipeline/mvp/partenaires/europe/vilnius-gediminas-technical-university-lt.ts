/** VILNIUS TECH : les listes « courses taught in English » des étudiants en échange, une page par faculté et par semestre. */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://vilniustech.lt/en/international-students/exchange-students/semester-year-exchange-studies-at-vilnius-tech';
const FACULTES = ['faculty-of-fundamental-sciences', 'faculty-of-electronics', 'faculty-of-mechanics'];
const SEMESTRES = ['autumn', 'spring'];
/** Départements retenus, lus au début du code : informatique, électronique, systèmes graphiques et d'information, mathématiques. */
const DEPARTEMENTS = /^(ELK|ELES|FMGS|FMIS|FMIT|FMMM|FMSA)/;
/** En mécatronique, seulement ce qui touche à la robotique, à l'IA et à la programmation. */
const MECATRONIQUE = /robot|mechatronic|artificial|programming|machine learning|control|sensor|recognition/i;
const adresse = (semestre: string, faculte: string): string => `${BASE}/courses-taught-in-english-${semestre}-semester/${faculte}/`;
const HORS = /\bproject$|practicum|bioengineering/i;

export function lireListe(page: string): CoursLuAsie[] {
  const $ = cheerio.load(page);
  const cours: CoursLuAsie[] = [];
  $('tr').each((_, tr) => {
    const cellules = $(tr).children('td');
    if (cellules.length < 6) return;
    const [, code, titre, niveau, credits] = cellules.toArray().map((c) => normalizeText($(c).text()));
    if (!/^[A-Z]{3,6}\d{4,6}$/.test(code ?? '') || !titre) return;
    const fiche = cellules.eq(5).find('.entry').first().clone();
    fiche.find('br, p, li').after('\n');
    /** Le texte qui suit un intertitre, jusqu'au prochain. */
    const rubrique = (nom: RegExp): string[] =>
      fiche
        .find('h5')
        .filter((_, h) => nom.test($(h).text()))
        .first()
        .nextUntil('h5')
        .text()
        .split('\n')
        .map(normalizeText)
        .filter(Boolean);
    /** Les consignes de présence ne disent rien du contenu. */
    const sansPresence = (l: string[]): string | null =>
      normalizeText(l.join(' ').replace(/[^.]*\b(attend|attendance|mandatory|compulsory)\b[^.]*(\.|$)/gi, '')) || null;
    const heures = rubrique(/Distribution of course hours/i);
    const fin = heures.findIndex((l) => /^part-time/i.test(l));
    const presentiel = (fin < 0 ? heures : heures.slice(0, fin)).filter((l) => /^(lectures|practical|laboratory)/i.test(l) && !/[-–]\s*0$/.test(l));
    const description = sansPresence(rubrique(/Annotation/i));
    const buts = sansPresence(rubrique(/Aim/i));
    cours.push({
      code: code!,
      titre,
      credits: Number(credits) || null,
      heures: presentiel.length > 0 ? `Full-time studies: ${presentiel.join(', ')}` : null,
      niveau: /^bachelor/i.test(niveau ?? '') ? 'premier-cycle' : /^master/i.test(niveau ?? '') ? 'cycles-superieurs' : null,
      description: description ?? buts,
      plan: description ? buts : null,
    });
  });
  return cours.filter((c) => !HORS.test(c.titre) && (DEPARTEMENTS.test(c.code) || (c.code.startsWith('MERS') && MECATRONIQUE.test(c.titre))));
}

const lecteur: LecteurEurope = {
  universite: 'vilnius-gediminas-technical-university-lt',
  preuveLangue: { texte: 'Listes officielles « Courses taught in English » destinées aux étudiants en échange.', url: adresse('autumn', 'faculty-of-electronics') },
  portee:
    'Listes d’automne et de printemps 2026-2027 des facultés de Fundamental Sciences, Electronics et Mechanics, seulement les départements d’informatique, ' +
    'd’électronique, de systèmes graphiques et d’information, de mathématiques et de mécatronique.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const semestre of SEMESTRES) {
      for (const faculte of FACULTES) {
        const url = adresse(semestre, faculte);
        const page = await lireOuRien(lire, url);
        if (!page) continue;
        for (const c of lireListe(html(page))) cours.push({ ...c, langues: ['en'], langueDescription: 'en', url, page });
      }
    }
    return cours;
  },
};

export default lecteur;
