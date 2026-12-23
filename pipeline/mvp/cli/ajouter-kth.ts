/**
 * KTH : `npx tsx pipeline/mvp/cli/ajouter-kth.ts`. Ajoute les cours choisis ci-dessous à la fin de la liste, sans toucher
 * aux cours présents : la liste vient d'une ancienne collecte, donc `npm run lire-europe` ne la relit pas.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as cheerio from 'cheerio';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { ecrireJson } from '../commun.js';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_COPIES_HOTES } from '../config.js';
import { copieDe } from '../partenaires/copies.js';
import { schemaCollecte, type CoursCollecte } from '../partenaires/coursHotes.js';
import { html, normalizeText, type Page } from '../partenaires/europe/modele.js';

const UNIVERSITE = 'kungliga-tekniska-hogskolan-kth-se';
const adresse = (code: string): string => `https://www.kth.se/student/kurser/kurs/${code}?l=en`;
/** Ferroviaire et transport collectif, énergie et environnement, TIC durables, multimédia, analyse, financement, développement. */
const AJOUTS = ['AF2901', 'AH2029', 'AH2036', 'AH2173', 'AL2121', 'DM1135', 'DM2720', 'ME2626', 'MJ2383', 'MJ2418', 'SD2307'];

interface Donnees {
  courseData: {
    courseInfo: { course_code: string; course_title: string; course_credits_label: string; course_level_code: string };
    syllabusList: { course_content?: string }[];
    roundsBySemester?: Record<string, { round_tutoring_language?: string }[]>;
  };
}

/** Texte d'un champ HTML, une ligne par paragraphe ou élément de liste. */
function texte(source: string): string {
  const $ = cheerio.load(source.replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$&\n'), null, false);
  return $.text().split('\n').map(normalizeText).filter(Boolean).join('\n');
}

/** `null` si la page ne publie ni contenu ni occasion en anglais. */
function lireFiche(page: Page): CoursCollecte | null {
  const brut = /window\.__compressed\w+ = "([^"]+)"/.exec(html(page))?.[1];
  if (!brut) return null;
  const { courseInfo: c, syllabusList, roundsBySemester } = (JSON.parse(decodeURIComponent(brut)) as Donnees).courseData;
  const anglais = Object.values(roundsBySemester ?? {}).flat().some((r) => /English/i.test(r.round_tutoring_language ?? ''));
  const contenu = texte(syllabusList[0]?.course_content ?? '');
  if (!anglais || contenu.length < 20 || /^No information/i.test(contenu)) return null;
  const source = { url: adresse(c.course_code), consulteLe: page.consulteLe };
  return {
    code: c.course_code,
    titre: normalizeText(c.course_title),
    credits: Number.parseFloat(c.course_credits_label) || null,
    heures: null,
    niveau: c.course_level_code === '1' ? 'premier-cycle' : c.course_level_code === '2' ? 'cycles-superieurs' : null,
    langues: ['en'],
    source,
    description: { texte: contenu, plan: null, langue: 'en', source: { ...source, sha256: page.sha256 } },
  };
}

async function ajouter(): Promise<void> {
  const fichier = join(DOSSIER_COLLECTE_HOTES, `${UNIVERSITE}.json`);
  const collecte = JSON.parse(readFileSync(fichier, 'utf8')) as { universite: string; cours: CoursCollecte[] };
  const presents = new Set(collecte.cours.map((c) => c.code));
  const fetcher = createPoliteFetcher({ minDelayMs: 1500 });
  for (const code of AJOUTS.filter((a) => !presents.has(a))) {
    const { copie, corps } = await copieDe(adresse(code), join(DOSSIER_COPIES_HOTES, UNIVERSITE), fetcher);
    const lu = lireFiche({ corps, consulteLe: copie.consulteLe, sha256: copie.sha256 });
    if (lu) collecte.cours.push(lu);
    else console.log(`${code} : pas de description en anglais`);
  }
  schemaCollecte.parse(collecte);
  ecrireJson(fichier, collecte);
  console.log(`${UNIVERSITE} : ${collecte.cours.length - presents.size} cours ajoutés, ${collecte.cours.length} en tout`);
}

await ajouter();
