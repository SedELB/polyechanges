/**
 * Luleå tekniska universitet : le plan du site donne les pages de cours (langue, niveau, crédits par occasion) ;
 * le plan de cours vient du service JSON que la page « syllabus » appelle elle-même.
 */
import { gunzipSync } from 'node:zlib';
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://www.ltu.se';
const PLAN = `${BASE}/appresource/4.7db5fec418c808c2ff6492c/12.da5e5f018bfadade6a4d24c/course/syllabus`;
/** Informatique et systèmes d'information, sécurité, électrotechnique, robotique et mathématiques. */
const CODES = /\/en\/education\/course\/[^/]+\/((?:d[07]\d{3}[edn]|a70\d{2}[ne]|e[07]\d{3}e|r[07]\d{3}e|m[07]\d{3}m)-[^/]*)$/;
const HORS = /thesis|project|special-stud|seminar|degree|trainees|research-design|research-stud|winter-school|for-employees|for-students|battery|musical|brain|neurochem/;

/** Ajoutés un à un (hors du domaine ci-dessus) : exploitation et maintenance, systèmes énergétiques. */
const AJOUTS = [
  'd70/d7012b-advanced-reliability-engineering',
  'd70/d7018b-industrial-ai-for-operation-and-maintenance',
  'd70/d7021b-reliability-and-maintenance-engineering',
  'f00/f0040t-sustainable-energy-systems',
];

export function lireListe(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!).filter((u) => CODES.test(u) && !HORS.test(u));
}

/** Objets que la page passe à ses composants. */
export function etats(source: string): Record<string, unknown>[] {
  return [...source.matchAll(/registerInitialState\('[^']+',(\{.*?\})\);/g)].map((m) => JSON.parse(m[1]!) as Record<string, unknown>);
}

interface Occasion {
  language?: string;
  semester?: string;
  period?: string;
}

export interface FicheLue {
  code: string;
  titre: string;
  credits: number | null;
  niveau: CoursEurope['niveau'];
  /** Occasion en anglais la plus récente : `HT 2026` (automne) ou `VT 2027` (printemps), et sa période. */
  semestre: string;
  periode: string;
}

export function lireFiche(source: string): FicheLue | null {
  const tous = etats(source);
  const cours = tous.find((e) => e.type === 'course') as { id: string; level?: string; credits?: string } | undefined;
  const occasions = tous.flatMap((e) =>
    Object.values((e.opportunityItems ?? {}) as Record<string, Occasion[]>).flatMap((l) => (Array.isArray(l) ? l : [])),
  );
  const rang = (o: Occasion): string => `${/\d{4}/.exec(o.semester ?? '')?.[0]}${/^Autumn/.test(o.semester ?? '') ? 'b' : 'a'}`;
  const anglaises = occasions.filter((o) => /English/i.test(o.language ?? '') && /(Autumn 202[67]|Spring 2027)/.test(o.semester ?? ''));
  /** L'année 2026-2027 d'abord. */
  const o = anglaises.sort((a, b) => rang(a).localeCompare(rang(b)))[0];
  const titre = normalizeText(cheerio.load(source)('h1').first().text());
  if (!cours || !o || !titre) return null;
  const credits = Number(/[\d,.]+/.exec(cours.credits ?? '')?.[0].replace(',', '.'));
  const niveau = /master|second/i.test(cours.level ?? '') ? 'cycles-superieurs' : /first|bachelor|basic|undergraduate/i.test(cours.level ?? '') ? 'premier-cycle' : null;
  return {
    code: cours.id,
    titre,
    credits: credits || null,
    niveau,
    semestre: `${/^Autumn/.test(o.semester!) ? 'HT' : 'VT'} ${/\d{4}/.exec(o.semester!)![0]}`,
    periode: /Period (\d)/.exec(o.period ?? '')?.[1] ?? '1',
  };
}

function texte(rubrique: { content?: string | null } | undefined): string | null {
  const source = (rubrique?.content ?? '').replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$& ');
  /** Certains textes gardent des guillemets échappés (\\"). */
  return normalizeText(cheerio.load(source, null, false).text().replace(/\\"/g, '"')) || null;
}

export function lirePlan(json: string): { description: string | null; plan: string | null } {
  const d = (JSON.parse(json) as { data?: Record<string, { content?: string | null }> }).data ?? {};
  const contenu = texte(d.courseContent);
  const buts = texte(d.coruseAim);
  return { description: contenu ?? buts, plan: contenu ? buts : null };
}

const lecteur: LecteurEurope = {
  universite: 'lulea-tekniska-universitet-se',
  preuveLangue: { texte: 'Champ « Language: English » de l’occasion de cours, sur chaque page de cours.', url: `${BASE}/en/education/course/d70/d7032e-software-engineering` },
  portee:
    'Cours D, A70, E, R et M (mathématiques) offerts en anglais en 2026-2027 ou à l’automne 2027, sans projets, mémoires ni cours spéciaux ; quelques cours de maintenance et d’énergie ajoutés un à un. ' +
    'Les cours dont la page n’affiche aucune occasion (donc aucune langue) manquent ; heures non publiées.',
  delaiMs: 1000,
  async collecter(lire) {
    const urls = new Set<string>();
    for (const n of [1, 2, 3]) {
      const page = await lire(`${BASE}/sitemap${n}.xml.gz`);
      const corps = page.corps[0] === 0x1f ? gunzipSync(page.corps) : page.corps;
      for (const u of lireListe(corps.toString('utf8'))) urls.add(u);
    }
    const cours: CoursEurope[] = [];
    for (const url of [...urls, ...AJOUTS.map((a) => `${BASE}/en/education/course/${a}`)].sort()) {
      const fiche = await lireOuRien(lire, url).then((p) => p && lireFiche(html(p)));
      if (!fiche) continue;
      const { semestre, periode, ...champs } = fiche;
      const page = await lireOuRien(lire, `${PLAN}?id=${champs.code}&semester=${encodeURIComponent(semestre)}&period=${periode}&svAjaxReqParam=ajax`);
      if (!page) continue;
      cours.push({ ...champs, ...lirePlan(html(page)), heures: null, langues: ['en'], langueDescription: 'en', url, page });
    }
    return cours;
  },
};

export default lecteur;
