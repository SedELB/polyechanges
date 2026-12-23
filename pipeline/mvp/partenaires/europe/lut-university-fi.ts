/** LUT University : l'interface publique de Sisu (recherche par préfixe de code, puis une fiche par cours). */
import * as cheerio from 'cheerio';
import { normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://sis-lut.funidata.fi';
const API = `${BASE}/kori/api`;
const UNIV = 'lut-university-root-id';
const PERIODE = 'lut-curriculum-period-2026-2027';
/** Logiciel, calcul scientifique, vision et analyse de données, électrotechnique. */
const PREFIXES = ['CT', 'BM20A', 'BM40A', 'BL40A', 'BL50A'];
const HORS =
  /thesis|internship|work experience|work practi[sc]e|literature study|research project|seminar|hackathon|grant writing|scientific writing|introduction to .*stud(ies|ying)|atmospher|wind |electrochem|spectroscopy|photonics/i;

interface Fiche {
  code: string;
  name: { en?: string };
  credits: { min: number; max: number };
  content?: { en?: string } | null;
  outcomes?: { en?: string } | null;
  searchTags?: string[];
  possibleAttainmentLanguages: string[];
}

function texte(source: string | undefined): string | null {
  const $ = cheerio.load((source ?? '').replace(/<br\s*\/?>|<\/(p|li|div|tr|h\d)>/gi, '$& '), null, false);
  /** La liste des manuels, à la fin, n'est pas le contenu du cours (elle nomme des personnes). */
  return normalizeText($.text()).replace(/\s*(study materials?|literature|course ?books?|recommended (reading|books?|literature))\s*:.*$/i, '') || null;
}

export function lireFiche(json: string): CoursLuAsie | null {
  const f = JSON.parse(json) as Fiche;
  /** Un cours offert aussi en finnois ne dit pas dans quelle langue il se donne : il est écarté. */
  if (!f.name.en || f.possibleAttainmentLanguages.join() !== 'urn:code:language:en') return null;
  const bac = f.searchTags?.includes('Bachelor');
  const maitrise = f.searchTags?.includes('Master');
  const contenu = texte(f.content?.en);
  const objectifs = texte(f.outcomes?.en);
  return {
    code: f.code,
    titre: normalizeText(f.name.en),
    credits: f.credits.min === f.credits.max ? f.credits.max : null,
    heures: null,
    niveau: bac === maitrise ? null : bac ? 'premier-cycle' : 'cycles-superieurs',
    description: contenu ?? objectifs,
    plan: contenu ? objectifs : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'lut-university-fi',
  preuveLangue: { texte: 'Champ « possibleAttainmentLanguages » de chaque fiche Sisu : anglais seulement.', url: `${BASE}/student/search` },
  portee:
    'Cours de 2026-2027 dont le code commence par CT, BM20A, BM40A, BL40A ou BL50A et qui se donnent en anglais seulement ; heures non publiées. ' +
    'Sans les mémoires, stages et séminaires.',
  delaiMs: 1000,
  async collecter(lire) {
    const ids = new Map<string, string>();
    for (const q of PREFIXES) {
      const url = `${API}/course-unit-search?universityOrgId=${UNIV}&curriculumPeriodId=${PERIODE}&uiLang=en&fullTextQuery=${q}&start=0&limit=1000`;
      const r = JSON.parse((await lire(url)).corps.toString('utf8')) as {
        searchResults: { id: string; code: string; name: string; attainmentLanguageUrns: string[] }[];
      };
      for (const c of r.searchResults)
        if (c.code.startsWith(q) && !HORS.test(c.name) && c.attainmentLanguageUrns.join() === 'urn:code:language:en') ids.set(c.code, c.id);
    }
    const cours: CoursEurope[] = [];
    for (const [, id] of [...ids].sort(([a], [b]) => a.localeCompare(b))) {
      const page = await lire(`${API}/course-units/${id}`);
      const fiche = lireFiche(page.corps.toString('utf8'));
      if (fiche) cours.push({ ...fiche, langues: ['en'], langueDescription: 'en', url: `${BASE}/student/courseunit/${id}`, page });
    }
    /** Le même cours offert sur un second campus porte le même titre suivi de « (Lahti) ». */
    const titres = new Set(cours.map((c) => c.titre.toLowerCase()));
    return cours.filter((c) => {
      const base = c.titre.replace(/\s*\(Lahti[^)]*\)$/i, '').toLowerCase();
      return base === c.titre.toLowerCase() || !titres.has(base);
    });
  },
};

export default lecteur;
