/**
 * UCLouvain : les programmes 2026-2027 (version anglaise) donnent la liste des cours, chaque fiche publie sa langue.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const BASE = 'https://uclouvain.be/en-';
const PROGRAMMES = ['sinf1ba', 'fsa1ba', 'info2m', 'sinf2m', 'map2m', 'elec2m', 'stat2m'];
const CODES = /en-cours-2026-((?:linfo|lingi|lelec|lepl|linma|lmat|lstat|ldata)\d{4})\b/g;
/** Thèses, stages, séminaires, projets généraux et matières hors du domaine. */
const HORS_DOMAINE =
  /thesis|internship|graduation|seminar|m[ée]moire|stage\b|^project \d|physic|chemi|mechanic|material|thermo|energy|power|electrical machine|drawing|biolog|become a tutor|professional integration|innovation classes|quantum|optic|laser|nano|photon/i;

/** Texte d'un bloc, une ligne par paragraphe ou élément de liste. */
function texte($: cheerio.CheerioAPI, el: ReturnType<cheerio.CheerioAPI>): string {
  const h = (el.html() ?? '').replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n');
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
  const rubrique = (nom: string): string => {
    const cellule = $('.fa_cell_1').filter((_, e) => normalizeText($(e).text()) === nom).first().next('.fa_cell_2');
    return texte($, cellule);
  };
  const langue = rubrique('Language').replace(/french[- ]friendly/gi, '');
  const langues: LangueCours[] = [];
  if (/english|anglais/i.test(langue)) langues.push('en');
  if (/french|fran[çc]ais/i.test(langue)) langues.push('fr');
  if (!titre || langues.length === 0) return null;
  const entete = normalizeText($('.fa_row_1').first().text());
  const credits = /([\d.]+)\s*credits/i.exec(entete)?.[1];
  const heures = /credits\s+((?:[\d.]+\s*h)(?:\s*\+\s*[\d.]+\s*h)*)/i.exec(entete)?.[1];
  const themes = rubrique('Main themes');
  const contenu = rubrique('Content');
  const description = themes.length >= 20 ? themes : contenu;
  const plan = [themes.length >= 20 ? contenu : '', rubrique('Learning outcomes')].filter(Boolean).join('\n');
  return {
    titre,
    credits: credits ? Number(credits) : null,
    heures: heures ? `${heures.replace(/\.0(?=\s*h)/g, '')} au total` : null,
    description: description || null,
    plan: plan || null,
    langues,
    langueDescription: langueTexte(description || plan),
  };
}

const lecteur: LecteurEurope = {
  universite: 'universite-catholique-de-louvain-be',
  preuveLangue: { texte: 'Rubrique « Language » de chaque fiche de cours 2026-2027.', url: `${BASE}cours-2026-linfo1121` },
  portee:
    'Cours LINFO, LELEC, LEPL, LINMA, LMAT, LSTAT et LDATA des programmes 2026-2027 en informatique, ingénieur civil, mathématiques appliquées, électricité et statistique. Les cours hors de ces programmes manquent.',
  async collecter(lire) {
    const niveaux = new Map<string, Set<CoursEurope['niveau']>>();
    for (const p of PROGRAMMES) {
      const page = await lireOuRien(lire, `${BASE}prog-2026-${p}-programme`);
      if (!page) continue;
      for (const m of html(page).matchAll(CODES)) {
        const n = niveaux.get(m[1]!) ?? new Set();
        niveaux.set(m[1]!, n.add(p.endsWith('1ba') ? 'premier-cycle' : 'cycles-superieurs'));
      }
    }
    const cours: CoursEurope[] = [];
    for (const [code, n] of [...niveaux].sort(([a], [b]) => a.localeCompare(b))) {
      const url = `${BASE}cours-2026-${code}`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche || HORS_DOMAINE.test(fiche.titre)) continue;
      cours.push({ code: code.toUpperCase(), ...fiche, niveau: n.size === 1 ? [...n][0]! : null, url, page });
    }
    return cours;
  },
};

export default lecteur;
