/**
 * Gabarit commun des fiches de cours des écoles de Grenoble INP : des pages d'index (liste des cours ou syllabus d'un
 * semestre) mènent à une fiche par cours, publiée en français et souvent aussi en anglais.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type Lire, type Page } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';
import { langueTexte } from './telecom-paris-fr.js';

const CODE = /^(?=.*\d)[0-9A-Z]{5,10}$/;

export interface LienCours {
  code: string;
  titre: string;
  url: string;
}

/** Liens vers les fiches : le code est l'infobulle du lien, ou la fin de son texte (« Titre - CODE »). */
export function lireIndex(page: string, adresse: string): LienCours[] {
  const $ = cheerio.load(page);
  return $('a.lien_interne[href]').toArray().flatMap((a) => {
    const texte = normalizeText($(a).text());
    const infobulle = $(a).attr('title') ?? '';
    const code = CODE.test(infobulle) ? infobulle : (/\s-\s*([0-9A-Z]+)$/.exec(texte)?.[1] ?? '');
    if (!CODE.test(code)) return [];
    const titre = normalizeText(texte.replace(new RegExp(`^-?\\s*${code}\\s*:`), '').replace(new RegExp(`\\s*-\\s*${code}$`), ''));
    return [{ code, titre, url: new URL($(a).attr('href')!.split('#')[0]!, adresse).href }];
  });
}

/** À partir de là, la rubrique ne décrit plus le contenu du cours. */
const FIN = /^(pr[eé]-?requisi?te?s?|pr[eé]-?requis|recommended prerequisite|bibliograph|references?\b|références?\b|textbooks?\b|contacts?\b|responsible|responsables?\b|intervenants?|teachers?\b|teaching staff|instructors?|lecturers?|enseignants?)/i;

export interface FicheGrenoble extends CoursLuAsie {
  langues: LangueCours[];
  /** Année de l'emploi du temps cité par la fiche (la première : 2025 pour 2025-2026). */
  annee: number | null;
  /** Noms des responsables, pour les retirer du texte. */
  noms: string[];
  /** Autres versions de la page. */
  versions: { en?: string; fr?: string };
}

const HEURES: [RegExp, string][] = [
  [/^(lectures|cm)$/i, 'de cours'],
  [/^(tutorials|td)$/i, 'de travaux dirigés'],
  [/^(laboratory works|tp)$/i, 'de laboratoire'],
  [/^(projects?|projet)$/i, 'de projet'],
];

export function lireFiche(page: string): FicheGrenoble | null {
  const $ = cheerio.load(page);
  if (!$('body.cours').length) return null;
  const complement = $('div.hsep').filter((_, d) => /Code de l.enseignement|Course ID/i.test($(d).text()));
  // Certaines écoles ne répètent pas le code au pied de la fiche : il termine alors le titre.
  const code = normalizeText(complement.find('strong').first().text()) || (/\s-\s*((?=[0-9A-Z]*\d)[0-9A-Z]{6,10})$/.exec(normalizeText($('h1').first().text()))?.[1] ?? '');
  const titre = normalizeText($('h1').first().text()).replace(new RegExp(`\\s*-\\s*${code}$`), '');
  if (!code) return null;
  // Le texte de remplacement de l'image dit « FR » même pour le drapeau anglais : c'est le fichier qui fait foi.
  const drapeaux = $('div.hsep').filter((_, d) => /Langue\(s\) d|language\(s\)/i.test($(d).text())).find('img[src*="drapeaux"]').toArray().map((i) => /drapeaux\/(\w+)\./.exec($(i).attr('src') ?? '')?.[1]);
  const langues = (['en', 'fr'] as const).filter((l) => drapeaux.includes(l));
  const annee = /(?:emploi du temps|course schedule for)\s+(\d{4})/i.exec($.text())?.[1];
  const ects = Number(/(\d+(?:[.,]\d+)?)\s*$/.exec(normalizeText($('#credits_ects').text()))?.[1]?.replace(',', '.'));

  const heures = $('#volume_horaire li').toArray().flatMap((li) => {
    const nom = normalizeText($(li).find('.fiche-definition__label').text());
    const n = Number(normalizeText($(li).text()).slice(nom.length).trim().replace(',', '.'));
    const quoi = HEURES.find(([r]) => r.test(nom))?.[1];
    return quoi && n > 0 ? [`${String(n).replace('.', ',')} h ${quoi}`] : [];
  });

  const rubrique = (noms: RegExp): string | null => {
    const bloc = $('div.hsep').filter((_, d) => noms.test(normalizeText($(d).children('h2').text()))).first().clone();
    bloc.children('h2').remove();
    bloc.find('style, script').remove();
    bloc.find('p, li, div, tr, h3, h4, br, span.h4').before('\n').after('\n');
    const lignes = bloc.text().replace(/https?:\/\/\S+|\S+@\S+/g, '').split('\n').map(normalizeText).filter(Boolean);
    const fin = lignes.findIndex((l) => FIN.test(l));
    const texte = normalizeText((fin < 0 ? lignes : lignes.slice(0, fin)).join(' '));
    return texte.length >= 20 ? texte : null;
  };
  const responsables = normalizeText($('div.hsep').filter((_, d) => /^respons/i.test(normalizeText($(d).children('h2').text()))).children('p').text());
  const noms = responsables.split(',').map(normalizeText).filter((n) => n.includes(' '));
  const contenu = rubrique(/^(content|contenu)/i);
  const objectifs = rubrique(/^(goal|objectif)/i);

  const version = (l: string): string | undefined => $(`link[rel="alternate"][hreflang^="${l}"]`).attr('href') || undefined;
  return {
    code,
    titre,
    credits: ects > 0 ? ects : null,
    heures: heures.length ? `${heures.join(', ')} au total` : null,
    // 3e, 4e et 5e année du cycle ingénieur (bac+3 à bac+5) ; les codes WM… (master) et KA… (Polytech) portent le semestre.
    niveau: /^(3|KA[A-Z]{2}[56]M)/.test(code) ? 'premier-cycle' : /^([45]|W[A-Z]+[789]|KA[A-Z]{2}[789]M)/.test(code) ? 'cycles-superieurs' : null,
    description: contenu ?? objectifs,
    plan: contenu && objectifs ? objectifs : null,
    langues,
    annee: annee ? Number(annee) : null,
    noms,
    versions: { en: version('en'), fr: version('fr') },
  };
}

interface Lue {
  fiche: FicheGrenoble;
  page: Page;
  url: string;
}

async function lireVersion(lire: Lire, url: string): Promise<Lue | null> {
  const page = await lireOuRien(lire, url);
  const fiche = page && lireFiche(html(page));
  return page && fiche ? { fiche, page, url } : null;
}

/** La fiche en anglais si son texte l'est vraiment, sinon la française. */
export async function lireCours(lire: Lire, url: string, anneeMin: number, parDefaut: LangueCours[] = []): Promise<(CoursEurope & { noms: string[] }) | null> {
  const lue = await lireVersion(lire, url);
  if (!lue || (lue.fiche.annee ?? 0) < anneeMin) return null;
  const complete = (l: Lue): boolean => !!l.fiche.titre && !!l.fiche.description;
  const enAnglais = (l: Lue): boolean => complete(l) && langueTexte(l.fiche.description!) === 'en';
  let choisie = lue;
  if (!enAnglais(lue)) {
    // Les deux versions sont sous /fr/formation/ : on essaie celles que la page annonce, l'anglaise d'abord.
    for (const autre of [lue.fiche.versions.en, lue.fiche.versions.fr]) {
      if (!autre || autre === url) continue;
      const seconde = await lireVersion(lire, autre);
      if (!seconde || seconde.fiche.code !== lue.fiche.code || !complete(seconde)) continue;
      if (enAnglais(seconde) || !complete(choisie)) choisie = seconde;
      if (complete(choisie)) break;
    }
  }
  const { fiche, page } = choisie;
  const langues = fiche.langues.length ? fiche.langues : parDefaut;
  if (!complete(choisie) || langues.length === 0) return null;
  const { annee: _a, versions: _v, ...cours } = fiche;
  return { ...cours, langues, description: fiche.description, langueDescription: langueTexte(fiche.description!), url: choisie.url, page };
}

const EVALUATION = /\([^()]*% of (the )?final grade\)|\b(mid-?term|final) exam\b[^.:]{0,40}\([^()]*%[^()]*\)/gi;

/** Intervenant nommé entre parenthèses : « (by Prénom NOM, …) ». */
const INTERVENANT = /\s*\((?:[Pp]rof\.?|[Bb]y) \p{Lu}[\p{Ll}-]+ \p{Lu}{2,}[^()]*\)/gu;

/**
 * Retire du texte les noms des responsables relevés sur l'ensemble des fiches : la phrase entière si elle est courte,
 * sinon le nom seul.
 */
export function sansNoms(cours: (CoursEurope & { noms: string[] })[]): CoursEurope[] {
  const echappe = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const formes = new Set<string>();
  for (const nom of cours.flatMap((c) => c.noms)) {
    const mots = nom.split(' ');
    const famille = mots.filter((m) => m === m.toUpperCase() && m.length > 2);
    const prenom = mots.filter((m) => !famille.includes(m));
    formes.add(nom);
    if (famille.length) formes.add(famille.join(' '));
    if (famille.length && prenom.length) formes.add(`${famille.join(' ')} ${prenom.join(' ')}`);
  }
  const nom = formes.size ? new RegExp(`(?<![\\p{L}])(${[...formes].map(echappe).join('|')})(?![\\p{L}])`, 'iu') : null;
  const nettoyer = (t: string | null): string | null => {
    if (!t) return t;
    const phrases = t.replace(EVALUATION, '').replace(INTERVENANT, '').split(/(?<=[.!?])\s+/);
    const gardees = phrases.flatMap((p) => {
      if (!nom || !nom.test(p)) return [p];
      return p.length < 250 ? [] : [p.replace(new RegExp(nom.source, 'giu'), '')];
    });
    return normalizeText(gardees.join(' ')) || null;
  };
  return cours.map(({ noms: _n, ...c }) => ({ ...c, description: nettoyer(c.description), plan: nettoyer(c.plan) }));
}

const HORS_COMMUN = /sport|anglais|english|allemand|espagnol|fran[cç]ais|french|langue|LV ?\d|stage|internship|entrepren|projet de fin|PFE|projet industriel|industrial project|tandem|soutien|mobilité|alternance|entreprise|engagement|APS\b/i;

/** Les fiches que mènent des pages de syllabus de semestre, les noms de responsables retirés. */
export async function collecterSemestres(
  lire: Lire,
  index: string[],
  { retenu = /./, anneeMin = 2025, max = 150, parDefaut }: { retenu?: RegExp; anneeMin?: number; max?: number; parDefaut?: LangueCours[] } = {},
): Promise<CoursEurope[]> {
  const liens = new Map<string, string>();
  for (const adresse of index) {
    const page = await lireOuRien(lire, adresse);
    if (!page) continue;
    for (const c of lireIndex(html(page), adresse)) {
      if (!HORS_COMMUN.test(c.titre) && retenu.test(c.titre) && !liens.has(c.code)) liens.set(c.code, c.url);
    }
  }
  const cours = [];
  for (const url of [...liens.values()].slice(0, 220)) {
    if (cours.length >= max) break;
    const c = await lireCours(lire, url, anneeMin, parDefaut);
    if (c) cours.push(c);
  }
  return sansNoms(cours);
}
