/** Télécom Paris : le catalogue des échanges (synapses) liste les UE ; chaque fiche publie sa langue et ses ECTS. */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type LangueCours, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://synapses.telecom-paris.fr';
const LISTE = `${BASE}/catalogue/2026-2027/diplome/1/PEI-echange-international-non-diplomant`;
/** Informatique, mathématiques appliquées, électronique, mathématiques ; sans les filières (regroupements d'UE) ni les projets. */
const UE = /\/ue\/\d+\/(APM|CSC|ECE|FMA)[^/]*$/;
const HORS = /(S1|S2)-TP-|modal-|projet/;

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href*="/ue/"]').toArray().map((a) => $(a).attr('href')!.split('?')[0]!);
  return [...new Set(liens)].filter((l) => UE.test(l) && !HORS.test(l)).sort();
}

/** Langue du texte, d'après ses mots outils. */
export function langueTexte(t: string): 'en' | 'fr' {
  const n = (r: RegExp): number => t.match(r)?.length ?? 0;
  return n(/\b(les?|des|une?|est|dans|pour|du)\b/gi) > n(/\b(the|and|of|to|is|with|will)\b/gi) ? 'fr' : 'en';
}

/** Rubriques d'évaluation ou de lectures : à retirer jusqu'au prochain titre. */
const A_RETIRER = /^(evaluation|évaluation|grading|assessment|modalités d.évaluation|r[ée]f[ée]rences?( bibliographiques?)?|bibliograph\w*|references|textbooks?|(further |suggested )?readings?|lecture suggérée|teaching staff|instructors?|enseignants?|intervenants?)\b[^.]{0,30}(:|$)/i;
const REPREND = /^((detailed )?(program|programme|syllabus|content|contenu|outline|topics|plan)|niveau requis|pr[ée]-?requis|prerequisites?)\b/i;
/** Lignes qui ne décrivent pas le contenu : équipe, langue, crédits. */
const A_SAUTER = /^(lecturers?|responsables?|coordinators?|teaching team|équipe pédagogique)\s*:|équipe pédagogique constituée|^(langue( du cours)?|cr[ée]dits?( ects)?|polycopié)\s*:|^langue du cours\b/i;
/** Référence à un livre ou à un article, publiée sans titre de rubrique. */
const REFERENCE = /(Springer|University Press|Univ\. Press|Academic Press|MIT Press|Wiley|Prentice|Perseus|AMS [Pp]ress|SIAM J\.|Proceedings of)\b|^\[\d+\]|^paper \d+\.|^([A-Z]\.[ -]?){1,3}[A-ZÉ][a-zé-]+(\.\s|\s*:\s*["«])/i;

function nettoyer(texte: string): string {
  const lignes = texte
    .replace(/\*\*|\\(?=[\[\]().-])/g, '')
    .replace(/\[[^\]]*\b(hours?|heures?|\d ?h)\b[^\]]*\]/gi, '')
    .replace(/https?:\/\/\S+|\S+@\S+/g, '')
    // Auteur cité entre parenthèses.
    .replace(/\s*\([A-Z]\. [A-Z][a-z]+\)/g, '')
    .split('\n')
    .map(normalizeText)
    .filter(Boolean);
  let retire = false;
  let sauterSuivante = false;
  const noms: string[] = [];
  const gardees: string[] = [];
  for (const l of lignes) {
    // Correspondance au référentiel de compétences du diplôme : ce n'est plus le contenu.
    if (/^(compétences? de rattachement|competency blocks?)/i.test(l)) break;
    // Notice biographique d'une personne nommée plus haut : elle termine le texte.
    if (noms.some((n) => l.toLowerCase().includes(n))) break;
    if (sauterSuivante) {
      sauterSuivante = false;
      continue;
    }
    if (A_SAUTER.test(l)) {
      sauterSuivante = /:$/.test(l);
      const nom = /^lecturer\s*:.*?\b([A-Z]{3,})\b/i.exec(l)?.[1];
      if (nom) noms.push(nom.toLowerCase());
      continue;
    }
    if (A_RETIRER.test(l)) retire = true;
    else if (REPREND.test(l)) retire = false;
    if (!retire && !REFERENCE.test(l)) gardees.push(l);
  }
  return normalizeText(gardees.join(' '));
}

export function lireFiche(page: string): (CoursLuAsie & { langues: LangueCours[] }) | null {
  const $ = cheerio.load(page);
  const code = normalizeText($('h1 span.code').first().text()).replace(/\s*:$/, '');
  const titre = normalizeText($('h1 span.titre').first().text());
  const publiees = $('.langues-occurrence p').text();
  const langues: LangueCours[] = [...(/anglais|english/i.test(publiees) ? (['en'] as const) : []), ...(/fran[cç]ais|french/i.test(publiees) ? (['fr'] as const) : [])];
  if (!code || !titre || langues.length === 0) return null;
  const tout = $.text();
  const heures = /(\d+(?:[.,]\d+)?) heures en présentiel/.exec(tout)?.[0] ?? null;
  const echange = $('section#PEI').text() || tout;
  const credits = Number(/Crédits ECTS acquis\s*:\s*(\d+(?:[.,]\d+)?)/.exec(echange)?.[1]?.replace(',', '.'));

  const main = $('#main-content-fiche-ue');
  main.find('style, script').remove();
  main.find('h2.titre_paragraphe, ul[role="tablist"]').before('\u0001');
  main.find('ul[role="tablist"]').prepend('FIN');
  main.find('p, li, div, tr, h2, h3, h4, br').after('\n');
  const rubriques = new Map<string, string>();
  for (const bloc of main.text().split('\u0001')) {
    const [nom = '', ...reste] = bloc.trim().split('\n');
    if (nom.startsWith('FIN')) break;
    rubriques.set(normalizeText(nom), nettoyer(reste.join('\n')));
  }
  const resume = rubriques.get('Descriptif') ?? '';
  const objectifs = rubriques.get('Objectifs pédagogiques') ?? '';
  return {
    code,
    titre,
    credits: credits > 0 ? credits : null,
    heures,
    // UE de 2e et 3e année du cycle ingénieur (bac+4 et bac+5).
    niveau: /^[A-Z]{3}_?[45]/.test(code) ? 'cycles-superieurs' : null,
    description: resume || objectifs || null,
    plan: resume && objectifs ? objectifs : null,
    langues,
  };
}

const lecteur: LecteurEurope = {
  universite: 'telecom-paris-fr',
  preuveLangue: { texte: 'Rubrique « Langues » de chaque fiche d’UE (par exemple « Langues : Anglais »)', url: LISTE },
  portee:
    'UE 2026-2027 d’informatique, mathématiques et électronique offertes aux étudiants en échange, sans les projets. ' +
    'Seules les UE dont la fiche publie la langue sont gardées ; beaucoup sont décrites en français.',
  async collecter(lire) {
    const cours = [];
    for (const lien of lireListe(html(await lire(LISTE)))) {
      const url = `${BASE}${lien}`;
      // Une fiche qui ne répond pas ne doit pas faire perdre les autres.
      const page = await lireOuRien(lire, url).catch((e: unknown) => (console.error(`${url} : ${String(e)}`), null));
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche) continue;
      cours.push({ ...fiche, langueDescription: langueTexte(fiche.description ?? ''), url, page });
    }
    return cours;
  },
};

export default lecteur;
