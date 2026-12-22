import * as cheerio from 'cheerio';
import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import { lireFichesSnuCse } from '../mvp/partenaires/descriptions.js';
import { type Collecteur, completer, coursLu, net, ouNul, type Page, sourceDe } from './commun.js';
import type { CoursLu } from './modele.js';

export const UNIVERSITE = 'snu-kr';

export const PAGES = {
  informatique: ['undergraduate', 'graduate'].map((c) => `https://cse.snu.ac.kr/en/academics/${c}/courses`),
  electrique: ['undergraduate', 'graduate'].map((c) => `https://ece.snu.ac.kr/en/academics/${c}/curriculum`),
} as const;

const TYPES: Readonly<Record<string, string>> = {
  전공필수: 'Spécialité obligatoire',
  전공선택: 'Spécialité au choix',
  교양: 'Formation générale',
};

/**
 * Fiches dont la version anglaise décrit un autre cours que la version coréenne : seul le coréen est gardé.
 * M2177.004300 : « Topics in Computer Systems » en anglais, « 딥러닝의 기초 » en coréen (titre publié du cours).
 */
const ANGLAIS_D_UN_AUTRE_COURS = new Set(['M2177.004300']);

const niveauDe = (page: Page): CoursLu['niveau'] => (page.url.includes('/undergraduate/') ? 'premier-cycle' : 'cycles-superieurs');

/** Département d'informatique : la page contient les titres et les descriptions, en coréen et en anglais. */
export function lireInformatique(page: Page): CoursLu[] {
  return lireFichesSnuCse(page.corps.toString('utf8')).map((f) => {
    const anglais = !ANGLAIS_D_UN_AUTRE_COURS.has(f.code);
    const original = f.ko.classification;
    if (original && !TYPES[original]) throw new Error(`Type de cours inconnu « ${original} » (${f.code})`);
    return coursLu({
      universite: UNIVERSITE,
      departement: 'informatique',
      code: f.code,
      niveau: niveauDe(page),
      titre: net(f.ko.name),
      titreAnglais: (anglais && net(f.en.name)) || null,
      description: (anglais ? ouNul(f.en.description) : null) ?? ouNul(f.ko.description),
      credits: f.credits || null,
      type: original ? { original, fr: TYPES[original]! } : null,
      source: sourceDe(page),
    });
  });
}

/** Département de génie électrique, en anglais. La page des cycles supérieurs range les cours par domaine. */
export function lireElectrique(page: Page): CoursLu[] {
  const $ = cheerio.load(page.corps.toString('utf8'));
  const cours = (code: string, titre: string, description: string, domaine = ''): CoursLu =>
    coursLu({
      universite: UNIVERSITE,
      departement: 'genie-electrique',
      code: net(code),
      niveau: niveauDe(page),
      titre: net(titre),
      description: ouNul(description),
      domainesPublies: domaine ? [domaine] : [],
      source: sourceDe(page),
    });
  const lus = $('p.subject')
    .map((_, p) => {
      const code = $(p).children('span').text();
      const titre = $(p).clone().children().remove().end().text();
      return cours(code, titre, $(p).nextAll('p.description').first().text());
    })
    .get();
  let domaine = '';
  $('table tr').each((_, tr) => {
    const td = $(tr).children('td').last();
    const tete = td.children('div').first();
    const code = tete.children('span').text();
    const publie = net($(tr).find('td strong').first().text());
    if (publie) domaine = publie;
    if (!net(code)) return;
    lus.push(cours(code, tete.clone().children().remove().end().text(), td.children('p').text(), domaine));
  });
  // Cours du tableau sans fiche dans la page. Un lien au code incomplet (« #430.47 ») n'identifie aucun cours.
  const vus = new Set(lus.map((c) => c.code));
  $('table a[href^="#"]').each((_, a) => {
    const code = /^#(M\d{4}\.\d{6}|\d{3}\.\d{3}[A-Z]?)$/.exec($(a).attr('href')!)?.[1];
    if (!code || vus.has(code)) return;
    vus.add(code);
    lus.push(cours(code, $(a).text(), ''));
  });
  for (const c of lus) if (!c.code || !c.titre) throw new Error(`Cours illisible dans ${page.url} : ${c.code || c.titre}`);
  return lus;
}

/** Listes de session : le numéro d'un cours commence par celui de son unité. */
export function departementDe(code: string): CoursLu['departement'] {
  if (/^(4190|M1522|M2177|F37)/.test(code)) return 'informatique';
  if (/^(430|M2608)/.test(code)) return 'genie-electrique';
  if (/^(326|3341|881|M1407|F31|F32)/.test(code)) return 'mathematiques';
  return 'autre';
}

export const collecterSnu: Collecteur = async (lire) => {
  const lus: CoursLu[] = [];
  for (const url of PAGES.informatique) lus.push(...lireInformatique(await lire(url)));
  for (const url of PAGES.electrique) lus.push(...lireElectrique(await lire(url)));
  return completer(lus, lireCollecte(`data/mvp/cours-hotes/${UNIVERSITE}.json`), departementDe);
};
