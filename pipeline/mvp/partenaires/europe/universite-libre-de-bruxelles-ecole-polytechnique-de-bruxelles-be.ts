/**
 * ULB (École polytechnique de Bruxelles et informatique) : la liste des cours vient des programmes 2026-2027, tels
 * que la page du programme les charge ; chaque fiche publie sa langue.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const BASE = 'https://www.ulb.be/en/programme/';
const PROGRAMMES: [requete: string, niveau: CoursEurope['niveau']][] = [
  ['anet=BA-INFO', 'premier-cycle'],
  ['anet=BA-IRCI', 'premier-cycle'],
  ['anet=MA-INFO', 'cycles-superieurs'],
  ['anet=MA-IREL', 'cycles-superieurs'],
  ['anet=MA-IRIF&finalite=M-IRIFS', 'cycles-superieurs'],
  ['anet=MA-IRIF&finalite=M-IRIFI', 'cycles-superieurs'],
];
const CODES = /\b(?:INFO|ELEC|MATH|STAT)-[A-Z]\d{3,4}\b/g;
/** Mémoires, stages, séminaires et matières hors du domaine. */
const HORS_DOMAINE = /thesis|internship|seminar|m[ée]moire|\bstage\b|physic|chemi|biolog|mechanic|thermo|power|energy/i;

const programme = (requete: string): string =>
  `https://www.ulb.be/ulb/api/formation?path=${encodeURIComponent(`/ksup/programme?gen=prod&${requete}&lang=en&`)}`;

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
  const rubrique = (nom: string): string => {
    const bloc = $('h2.paragraphe__titre--1')
      .filter((_, e) => normalizeText($(e).text()).startsWith(nom))
      .first()
      .next('.paragraphe__contenu--1')
      .clone();
    // Les listes de cours liés sont chargées à part ; leurs intertitres ne décrivent pas le cours.
    bloc.find('.prgULB').remove();
    return texte(bloc.html() ?? '');
  };
  const langue = normalizeText($('.fiche-technique__colonne--4').text());
  const langues: LangueCours[] = [];
  if (/english/i.test(langue)) langues.push('en');
  if (/french/i.test(langue)) langues.push('fr');
  if (!titre || langues.length === 0) return null;
  const credits = /ECTS credits\s*(\d+(?:\.\d+)?)/i.exec(normalizeText($('.fiche-technique__colonne--2').text()))?.[1];
  const description = rubrique('Course content');
  const plan = rubrique('Objectives');
  return {
    titre,
    credits: credits ? Number(credits) : null,
    heures: null,
    description: description || null,
    plan: plan || null,
    langues,
    langueDescription: langueTexte(description || plan),
  };
}

const lecteur: LecteurEurope = {
  universite: 'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be',
  preuveLangue: { texte: 'Rubrique « Language(s) of instruction » de chaque fiche de cours.', url: `${BASE}info-h417` },
  portee:
    'Cours INFO, ELEC, MATH et STAT des programmes 2026-2027 BA-INFO, BA-IRCI, MA-INFO, MA-IREL et MA-IRIF. Les heures ne sont pas publiées ; les cours hors de ces programmes manquent.',
  async collecter(lire) {
    const niveaux = new Map<string, Set<CoursEurope['niveau']>>();
    for (const [requete, niveau] of PROGRAMMES) {
      const page = await lireOuRien(lire, programme(requete));
      if (!page) continue;
      for (const code of (JSON.parse(html(page)) as { html: string }).html.match(CODES) ?? []) {
        niveaux.set(code, (niveaux.get(code) ?? new Set()).add(niveau));
      }
    }
    const cours: CoursEurope[] = [];
    for (const [code, n] of [...niveaux].sort(([a], [b]) => a.localeCompare(b))) {
      const url = `${BASE}${code.toLowerCase()}`;
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche || HORS_DOMAINE.test(fiche.titre)) continue;
      cours.push({ code, ...fiche, niveau: n.size === 1 ? [...n][0]! : null, url, page });
    }
    return cours;
  },
};

export default lecteur;
