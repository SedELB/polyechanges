/** IMT Mines Alès : un syllabus PDF par UE, listé sur les pages des programmes d’ingénieur. */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.imt-mines-ales.fr';
const PROGRAMMES = [
  `${BASE}/programme-formation-dingenieur-generaliste`,
  `${BASE}/formations/ingenieur-de-specialite-par-apprentissage/ingenieur-informatique-et-reseaux`,
];
const INTERNATIONAL = `${BASE}/en/international/international-students-imt-mines-ales-0`;
/** UE d’informatique, de mathématiques et de la spécialisation 2IA ; sans langues, projets, stages ni management. */
const UTILE = /\/(TC_(5_1|5_2|6_1|6_3|7_1)_|2IA|INFRES_)[^/]*\.pdf$/;
const HORS = /linguistique|d[eé]veloppement personnel|d[eé]veloppement de l.ing|devenir|agir en|comprendre le r|projet|conf[eé]rences|[eé]tude technique|mission|stage/i;

export function lireListe(page: string): string[] {
  const $ = cheerio.load(page);
  const liens = $('a[href$=".pdf"]').toArray().map((a) => new URL($(a).attr('href')!, BASE).href);
  return [...new Set(liens)].filter((l) => UTILE.test(l) && !HORS.test(decodeURIComponent(l))).sort();
}

/** Texte joint : les mots coupés en fin de ligne sont recollés. */
const joindre = (lignes: string[]): string => normalizeText(lignes.join('\n').replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2').replace(/https?:\/\/\S+/g, ''));

/** La première page décrit l’UE ; chaque élément constitutif publie ensuite son « Plan de cours ». */
export function lireUe(pages: string[][]): Omit<CoursLuAsie, 'code' | 'niveau'> & { code: string; semestre: number } | null {
  const premiere = pages[0] ?? [];
  const debut = premiere.findIndex((l) => l.startsWith('Pourquoi cette UE'));
  const fin = premiere.findIndex((l) => l === 'coefficient');
  const entete = /^(\S+) (.+?)(?: FIG| FIA| INFRES)? S(\d+)$/.exec(premiere[debut - 1] ?? '');
  if (debut < 0 || fin < 0 || !entete) return null;
  const [, code, titre, semestre] = entete;
  const tout = pages.flat();
  const i = tout.findIndex((l) => /Nombre d.ECTS$/.test(l));
  const chiffres = /^([\d.]+) ([\d.]+) ([\d.]+)$/.exec(tout[i + 1] ?? '');

  const elements: string[] = [];
  let element = '';
  let dedans = false;
  let lignes: string[] = [];
  const clore = (): void => {
    if (lignes.length > 0) elements.push(`${element} : ${joindre(lignes)}`);
    lignes = [];
    dedans = false;
  };
  for (const l of tout) {
    const t = new RegExp(`^${code}-\\w+ (.+?) S\\d+$`).exec(l);
    if (/^(SYLLABUS FORMATIONS|Ressources et références|Ressources|Bibliographie|Moyens|Méthodes?\b.*:?$)/i.test(l)) clore();
    else if (t) element = t[1]!;
    else if (/^(Plan de cours|Programme et contenu)\s*:?$/i.test(l)) dedans = true;
    else if (dedans) lignes.push(l);
  }
  clore();
  return {
    code: code!,
    titre: titre!.trim(),
    semestre: Number(semestre),
    credits: chiffres ? Number(chiffres[3]) : null,
    heures: chiffres ? `${chiffres[1]} h d’enseignement encadré au total` : null,
    description: joindre(premiere.slice(debut + 1, fin).filter((l) => !/Eléments constitutifs/i.test(l))) || null,
    plan: elements.join(' ') || null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'imt-mines-ales-fr',
  preuveLangue: {
    texte: '« For students who are not native French speakers, a minimum proficiency level (B2) is required before arrival in France. »',
    url: INTERNATIONAL,
  },
  portee:
    'Syllabus 2025-2026 des UE d’informatique, mathématiques et 2IA des formations d’ingénieur (généraliste, et informatique et ' +
    'réseaux par apprentissage), sans projets ni stages. Décrits en français.',
  async collecter(lire) {
    const liens = new Set<string>();
    for (const p of PROGRAMMES) for (const l of lireListe(html(await lire(p)))) liens.add(l);
    const cours: CoursEurope[] = [];
    for (const url of liens) {
      const page = await lireOuRien(lire, url);
      const ue = page && lireUe(await pagesPdf(page));
      if (!page || !ue) continue;
      const { semestre, ...c } = ue;
      // Semestres 5 et 6 : première année du cycle ingénieur (niveau licence).
      const niveau = semestre >= 7 ? ('cycles-superieurs' as const) : ('premier-cycle' as const);
      cours.push({ ...c, niveau, langues: ['fr'], langueDescription: 'fr', url, page });
    }
    return cours;
  },
};

export default lecteur;
