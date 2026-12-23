/**
 * INSA Toulouse : les pages de programme (spécialités et trois premières années) mènent à une page par
 * enseignement (description, objectifs, heures). Aucun code ni crédit n'y est publié : le code est le nom de la page.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueTexte } from './telecom-paris-fr.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.insa-toulouse.fr';
const PREUVE = `${BASE}/en/formation/formation-en/licence-ingenieur-insa-de-toulouse-annees-1-2-et-3/`;
/** Hors spécialités : humanités, langues, sport, projets, stages, énergie, chimie et sécurité industrielle. */
const HORS =
  /domaine|droit|finance|stratégie|^LV ?\d|^APS|PPI|QSE|english|anglais|stage|portfolio|projet|project|psychologie|management|prospective|humanit|SHSJ|safety|toxic|qualitative|quantitative|biomasse|méthanisation|photovolt|chaleur|mix électrique|électricité|énergie|energ|qualité|reading seminar|écono|écolog|PENSER|physique statistique|mécanique|actionneur|convertisseur|durée de vie|chimi|bio|nano/i;
/** Dans les trois premières années, communes à toutes les filières : informatique, mathématiques et électronique seulement. */
const TRONC = /algo|programm|informatique|algèbre|analyse (mathématique|numérique)|probabil|statisti|logique|discr|signal|électronique|automati|réseaux|base de données|bases de données|architecture|système[s]? (d'exploitation|numérique|logique)|logiciel/i;
const PROGRAMMES: [page: string, filtre: RegExp | null, niveau: CoursLuAsie['niveau']][] = [
  ['ingenieur-specialite-informatique-et-reseaux', null, 'cycles-superieurs'],
  ['ingenieur-specialite-mathematiques-appliquees', null, 'cycles-superieurs'],
  ['ingenieur-insa-de-toulouse-annees-1-2-et-3', TRONC, 'premier-cycle'],
];

export function lireProgramme(page: string): { titre: string; url: string }[] {
  const $ = cheerio.load(page);
  return $('a[href*="/unite_denseignement/"]').toArray().map((a) => ({ titre: normalizeText($(a).text()), url: new URL($(a).attr('href')!, BASE).href }));
}

export function lireFiche(page: string): Pick<CoursLuAsie, 'titre' | 'heures' | 'description' | 'plan'> | null {
  const $ = cheerio.load(page);
  const corps = $('.et-l--body');
  const titre = normalizeText(corps.find('h1').first().text());
  if (!titre) return null;
  corps.find('style, script').remove();
  corps.find('p, li, div, h1, h2, h3, h4, br').before('\n').after('\n');
  const lignes = corps.text().replace(/https?:\/\/\S+|\S+@\S+/g, '').split('\n').map(normalizeText).filter(Boolean);
  const rubrique = (nom: string): string => {
    const debut = lignes.indexOf(nom);
    if (debut < 0) return '';
    const suite = lignes.slice(debut + 1);
    const fin = suite.findIndex((l) => /^(Description|Objectifs|Pré-requis.*|Évaluation|Infos pratiques|En bref|Bibliographie)\s*:?$/.test(l));
    return normalizeText(suite.slice(0, fin < 0 ? undefined : fin).join(' ').replace(/(^| )\* /g, ' ; ').replace(/^ ; /, ''));
  };
  const description = rubrique('Description');
  const objectifs = rubrique('Objectifs');
  const h = Number(/Nombre d.heures : ?(\d+(?:\.\d+)?)/.exec(lignes.join(' '))?.[1]);
  return {
    titre,
    heures: h > 0 ? `${String(h).replace('.', ',')} h au total` : null,
    description: description || objectifs || null,
    plan: description && objectifs ? objectifs : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr',
  preuveLangue: {
    texte: '« Click HERE to access the 5 years training offer in French » ; les cours en anglais sont dans une brochure à part',
    url: PREUVE,
  },
  portee:
    'Enseignements des spécialités Informatique et réseaux et Mathématiques appliquées, et informatique, mathématiques et ' +
    'électronique des trois premières années. Ni code ni crédits publiés par enseignement ; la brochure des cours en anglais n’a pas été lue.',
  async collecter(lire) {
    const liens = new Map<string, CoursLuAsie['niveau']>();
    for (const [nom, filtre, niveau] of PROGRAMMES) {
      for (const { titre, url } of lireProgramme(html(await lire(`${BASE}/formation/${nom}/`)))) {
        if (!HORS.test(titre) && (!filtre || filtre.test(titre)) && !liens.has(url)) liens.set(url, niveau);
      }
    }
    const cours: CoursEurope[] = [];
    // La même fiche est souvent publiée sous plusieurs adresses (une par orientation).
    const vues = new Set<string>();
    for (const [url, niveau] of [...liens].slice(0, 190)) {
      const page = await lireOuRien(lire, url);
      const fiche = page && lireFiche(html(page));
      if (!page || !fiche?.description) continue;
      const cle = `${fiche.titre}|${fiche.description}`;
      if (vues.has(cle)) continue;
      vues.add(cle);
      const code = new URL(url).pathname.split('/').filter(Boolean).pop()!;
      cours.push({ ...fiche, code, credits: null, niveau, langues: ['fr'], langueDescription: langueTexte(fiche.description), url, page });
    }
    return cours;
  },
};

export default lecteur;
