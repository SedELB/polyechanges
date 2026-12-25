/**
 * Mines Saint-Étienne : syllabus.emse.fr, dont les pages publiques lisent une interface JSON (menu du cycle, puis une
 * fiche par unité pédagogique). La version anglaise est demandée par `lang=en`.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';
import { langueTexte } from './telecom-paris-fr.js';

const BASE = 'https://syllabus.emse.fr';
const API = `${BASE}/back/api`;
const CYCLES = ['ISMIN', 'ICM'];
const FICHE_ECOLE = 'https://www.mines-stetienne.fr/fact_sheet_international_student';

/** Informatique, données, mathématiques, signal, électronique numérique, robotique ; sans les projets ni les langues. */
const UTILE =
  /comput|informati|data|math|signal|image|network|web|graph|optimi[sz]|statist|probabil|stochast|learning|intelligence|algorithm|program|numeri|software|secur|robot|digital|processor|embedded|operating|system verilog|microcontroller|cyber|crypto|cloud|iot|connected object|automat|control/i;
const HORS = /project|projet|challenge|internship|english|language|seminar|visit|management|law|sport|pitch|hackathon|defen[sc]e/i;

export interface Entree {
  id: number;
  code: string | null;
  nom: string;
}

/** Les unités pédagogiques du menu d’un cycle dont le titre est utile. */
export function lireMenu(json: string): Entree[] {
  const trouvees = new Map<number, Entree>();
  const visiter = (x: unknown): void => {
    if (!x || typeof x !== 'object') return;
    const e = x as Entree & { type?: string };
    if (e.type === 'up' && UTILE.test(e.nom) && !HORS.test(e.nom)) trouvees.set(e.id, e);
    Object.values(x).forEach(visiter);
  };
  visiter(JSON.parse(json));
  return [...trouvees.values()].sort((a, b) => a.id - b.id);
}

/** Intervenants cités dans le contenu (« provided by A. Nom et B. Nom », « (A. Nom) »). */
const NOM = String.raw`(?:\p{Lu}\.\s?)+\p{Lu}[\p{Ll}'’-]+(?:-\p{Lu}[\p{Ll}'’]+)*`;
const INTERVENANTS = new RegExp(
  String.raw`(?:[-–,]\s*)?(?:Intervention (?:by|of|de) |(?:courses? ?/ ?practical works? )?(?:provided|given) by )${NOM}(?:\s*(?:,|et|and)\s*${NOM})*|\s*\(${NOM}\)`,
  'gu',
);

/** HTML d’une rubrique, sans ses liens vers des fichiers. */
function texte(brut: string | null): string | null {
  if (!brut) return null;
  const $ = cheerio.load(brut);
  $('a, .file-name').remove();
  $('p, li, br, div, tr').after('\n');
  const t = normalizeText($.text().replace(/https?:\/\/\S+|\S+@\S+/g, '').replace(/More information ?s? ?:/gi, '').replace(INTERVENANTS, ''));
  return t || null;
}

/** « objectifs » et « programme » sont des listes JSON ; les intitulés répétés (cours, travaux pratiques) sont gardés. */
function liste(brut: string | null): string | null {
  if (!brut) return null;
  const l = JSON.parse(brut) as { nom?: string; contenu?: string }[];
  return texte(l.map((x) => [x.nom, x.contenu].filter(Boolean).join(' : ')).join('\n'));
}

interface Fiche {
  code: string | null;
  nom: string;
  nb_heures: number | string | null;
  credits: string | null;
  parent_id: number;
  langue_ens: { value: string }[];
  description: string | null;
  objectifs: string | null;
  programme: string | null;
}

export function lireFiche(json: string): (CoursLuAsie & { langues: LangueCours[]; gp: number }) | null {
  const f = (JSON.parse(json) as { data: Fiche | null }).data;
  if (!f?.nom) return null;
  const langues = f.langue_ens.map((l) => l.value).filter((v): v is LangueCours => v === 'en' || v === 'fr');
  const description = texte(f.description);
  const programme = liste(f.programme);
  const objectifs = liste(f.objectifs);
  const credits = Number(f.credits);
  return {
    code: f.code ?? '',
    titre: normalizeText(f.nom),
    credits: credits > 0 ? credits : null,
    heures: Number(f.nb_heures) > 0 ? `${Number(f.nb_heures)} h au total` : null,
    niveau: 'cycles-superieurs',
    description: description ?? programme ?? objectifs,
    plan: description ? (programme ?? objectifs) : null,
    // Sans langue publiée, la règle de l’école : les cycles d’ingénieur se donnent surtout en français.
    langues: langues.length > 0 ? langues : ['fr'],
    gp: f.parent_id,
  };
}

const lecteur: LecteurEurope = {
  universite: 'mines-saint-etienne-fr',
  preuveLangue: { texte: '« These programmes are mainly taught in French. » (et la langue de la fiche quand elle est publiée)', url: FICHE_ECOLE },
  portee:
    'Unités d’informatique, mathématiques, signal et électronique des cycles d’ingénieur ISMIN et ICM (syllabus.emse.fr), ' +
    'sans les projets. ECTS rarement publiés à ce niveau.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const cycle of CYCLES) {
      for (const e of lireMenu(html(await lire(`${API}/menuitems/${cycle}?lang=en&nav=true`)))) {
        const page = await lireOuRien(lire, `${API}/modules/${e.id}?lang=en`);
        const fiche = page && lireFiche(html(page));
        if (!page || !fiche) continue;
        const { gp, ...c } = fiche;
        const code = c.code || `${cycle}-${e.id}`;
        const url = `${BASE}/cycle/${cycle}/gp/${gp}/up/${e.id}`;
        cours.push({ ...c, code, langueDescription: langueTexte(c.description ?? ''), url, page });
      }
    }
    return cours;
  },
};

export default lecteur;
