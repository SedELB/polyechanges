/**
 * KU Leuven : les masters « Engineering: Computer Science » et « Artificial Intelligence » du guide 2026-2027
 * listent les cours ; chaque fiche publie sa langue.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const BASE = 'https://onderwijsaanbod.kuleuven.be/';
const PROGRAMMES = ['SC_52364422', 'SC_51016880'];
/** Fiches de la version anglaise ; les cours donnés en néerlandais ont leur adresse sous /n/. */
const LIENS = /syllabi\/e\/([A-Z]\d{2}[A-Z]\d[A-Z]{2})\b/g;
/** Mémoires, stages, cours de langue et matières hors du domaine. */
const HORS_DOMAINE = /thesis|internship|seminar|\bdutch\b|\bstage\b|physic|chemi|biolog|mechanic|thermo|power|energy/i;

/** Texte d'un bloc, une ligne par paragraphe ou élément de liste. */
function texte(source: string): string {
  const h = source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
  return cheerio.load(h, null, false).text().split('\n').map(normalizeText).filter(Boolean).join('\n');
}

export type FicheLue = Omit<CoursEurope, 'niveau' | 'url' | 'page'>;

export function lireFiche(source: string): FicheLue | null {
  const $ = cheerio.load(source);
  const t = /^(.+?)\s*\(B-KUL-([A-Z0-9]+)\)$/.exec(normalizeText($('h2').filter((_, e) => $(e).text().includes('B-KUL-')).first().text()));
  const entete = $('.card-body-right').first().find('p').toArray().map((p) => normalizeText($(p).text()));
  const tout = entete.join(' | ');
  const langues: LangueCours[] = [];
  if (entete.some((l) => /\bEnglish\b/.test(l))) langues.push('en');
  if (entete.some((l) => /\bFrench\b/.test(l))) langues.push('fr');
  if (!t || langues.length === 0) return null;
  const credits = /(\d+(?:\.\d+)?) ECTS credits/.exec(tout)?.[1];
  const volume = /([\d.]+) hours/.exec(tout)?.[1];
  // Une rubrique « Content » par activité (cours, exercices, projet).
  const contenus = $('[id$="-9010"]').toArray().map((e) => {
    const bloc = $(e).clone();
    bloc.find('.only-print').remove();
    return texte(bloc.html() ?? '');
  });
  const objectifs = $('#tab-doelstellingen').first().clone();
  objectifs.find('h3, .only-print').remove();
  const description = [...new Set(contenus)].filter(Boolean).join('\n');
  return {
    code: t[2]!,
    titre: t[1]!,
    credits: credits ? Number(credits) : null,
    heures: volume ? `${volume.replace('.', ',')} h au total` : null,
    description: description || null,
    plan: texte(objectifs.html() ?? '') || null,
    langues,
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'katholieke-universiteit-leuven-ku-leuven-be',
  preuveLangue: { texte: 'Langue d’enseignement publiée en tête de chaque fiche (guide 2026-2027).', url: `${BASE}syllabi/e/H02A0AE` },
  portee: 'Cours en anglais des masters « Engineering: Computer Science » et « Artificial Intelligence » 2026-2027. Les bacheliers, surtout en néerlandais, n’ont pas été lus.',
  async collecter(lire) {
    const codes = new Set<string>();
    for (const p of PROGRAMMES) {
      const page = await lireOuRien(lire, `${BASE}opleidingen/e/${p}.htm`);
      if (page) for (const m of html(page).matchAll(LIENS)) codes.add(m[1]!);
    }
    const cours: CoursEurope[] = [];
    for (const code of [...codes].sort()) {
      const url = `${BASE}syllabi/e/${code}`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche || HORS_DOMAINE.test(fiche.titre)) continue;
      cours.push({ ...fiche, niveau: 'cycles-superieurs', url, page });
    }
    return cours;
  },
};

export default lecteur;
