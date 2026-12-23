/**
 * Université de Liège : les programmes 2026-2027 donnent la liste des cours, chaque fiche publie sa langue.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const BASE = 'https://www.programmes.uliege.be/cocoon/20262027/en/';
/** Bacheliers (A1) et masters (A2) en informatique, science des données, ingénieur civil et électricité. */
const PROGRAMMES = [
  'A1INFO01', 'A1ICIV01', 'A2SCSS01', 'A2SSYS01', 'A2SMAN01', 'A2SSEC01', 'A2SISY01', 'A2SIMA01', 'A2SDAT01', 'A2SIDA01', 'A2SDEV01', 'A2SNEU01',
];
const CODES = /cours\/((?:INFO|ELEN|MATH|SYST|STAT)\d{4})-(\d+)\.html/g;
/** Projets, stages, travaux de fin d'études et matières hors du domaine. */
const HORS_DOMAINE = /thesis|internship|seminar|\bstage\b|^(integrated |student )?project\b|physic|chemi|biolog|mechanic|thermo|power|energy/i;

/** Texte d'un bloc, une ligne par paragraphe ou élément de liste. */
function texte(source: string): string {
  const h = source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
  return cheerio.load(h, null, false).text().split('\n').map(normalizeText).filter(Boolean).join('\n');
}

const FRANCAIS = / (le|la|les|des|une|est|sont|dans|pour|aux|cours|étudiant) /gi;
const ANGLAIS = / (the|of|and|is|are|for|with|to|this|will) /gi;
export function langueTexte(t: string): 'en' | 'fr' {
  const s = ` ${t.replace(/\s+/g, '  ')} `;
  return (s.match(FRANCAIS)?.length ?? 0) > (s.match(ANGLAIS)?.length ?? 0) ? 'fr' : 'en';
}

export type FicheLue = Omit<CoursEurope, 'niveau' | 'url' | 'page' | 'code'>;

export function lireFiche(source: string): FicheLue | null {
  const $ = cheerio.load(source);
  const titre = normalizeText($('h1').first().text());
  const rubrique = (id: string): string => {
    const section = $(`#${id}`).closest('section').clone();
    section.find(`#${id}`).remove();
    return texte(section.html() ?? '');
  };
  const langue = rubrique('rubm_lang');
  const langues: LangueCours[] = [];
  if (/english/i.test(langue)) langues.push('en');
  if (/french/i.test(langue)) langues.push('fr');
  if (!titre || langues.length === 0) return null;
  const credits = /(\d+(?:\.\d+)?)\s*cr[ée]dits?/i.exec(rubrique('rubm_nbcred'))?.[1];
  const duree = rubrique('rubm_duree').replace(/\n/g, ', ');
  const description = rubrique('rub_APER');
  const plan = rubrique('rub_OBJT');
  return {
    titre,
    credits: credits ? Number(credits) : null,
    heures: duree ? `${duree} au total` : null,
    description: description || null,
    plan: plan || null,
    langues,
    langueDescription: langueTexte(description || plan),
  };
}

const lecteur: LecteurEurope = {
  universite: 'universite-de-liege-be',
  preuveLangue: { texte: 'Rubrique « Language(s) of instruction » de chaque fiche de cours 2026-2027.', url: `${BASE}cours/INFO0054-1.html` },
  portee:
    'Cours INFO, ELEN, MATH, SYST et STAT des programmes 2026-2027 en informatique, science des données, ingénieur civil et électricité. Les cours hors de ces programmes manquent.',
  async collecter(lire) {
    const liste = new Map<string, Set<CoursEurope['niveau']>>();
    for (const p of PROGRAMMES) {
      const page = await lireOuRien(lire, `${BASE}programmes/${p}_C.html`);
      if (!page) continue;
      for (const m of html(page).matchAll(CODES)) {
        const cle = `${m[1]}-${m[2]}`;
        const n = liste.get(cle) ?? new Set();
        liste.set(cle, n.add(p.startsWith('A1') ? 'premier-cycle' : 'cycles-superieurs'));
      }
    }
    const cours: CoursEurope[] = [];
    for (const [code, n] of [...liste].sort(([a], [b]) => a.localeCompare(b))) {
      const url = `${BASE}cours/${code}.html`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche || HORS_DOMAINE.test(fiche.titre)) continue;
      cours.push({ code, ...fiche, niveau: n.size === 1 ? [...n][0]! : null, url, page });
    }
    return cours;
  },
};

export default lecteur;
