/**
 * ETSIT (UPM, Madrid) : une page par diplôme liste les cours donnés en anglais, chacun avec son guide d'apprentissage.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueGuide, lireGuideUpm } from './upm.js';

const BASE = 'https://www.etsit.upm.es/internacional/estudiantes-extranjeros/que-asignaturas-puedo-cursar/courses-given-in-english-at-etsit-upm';
const DIPLOMES = {
  'bachelor-of-engineering-in-telecommunication-technologies-and-services': 'premier-cycle',
  'master-in-telecommunication-engineering': 'cycles-superieurs',
  'master-of-science-in-signal-theory-and-communications': 'cycles-superieurs',
  'master-of-science-in-biomedical-engineering': 'cycles-superieurs',
  'master-of-science-in-neurotechnology': 'cycles-superieurs',
} as const;
const HORS_SUJET = /thesis|internship|practicum|physic|biolog|physiolog|anatom|biomaterial|chemi|spanish|final degree|english for|talleres|clinical seminars/i;

export interface LigneEtsit {
  code: string;
  titre: string;
  credits: number | null;
  guide: string | null;
}

export function lireListe(source: string): LigneEtsit[] {
  const $ = cheerio.load(source);
  return $('tr')
    .toArray()
    .flatMap((tr) => {
      const cellules = $(tr)
        .children('td')
        .toArray()
        .map((td) => normalizeText($(td).text()));
      const i = cellules.findIndex((c) => /^\d{8}$/.test(c));
      if (i < 0) return [];
      const [code = '', , titre = '', , ects = ''] = cellules.slice(i);
      if (!titre || HORS_SUJET.test(titre)) return [];
      const guide = $(tr).find('a[href*=".pdf"]').attr('href') ?? null;
      return [{ code, titre, credits: Number(ects.replace(',', '.')) || null, guide: guide && new URL(guide, BASE).href }];
    });
}

const lecteur: LecteurEurope = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es',
  preuveLangue: { texte: 'COURSES given in English at ETSIT-UPM', url: `${BASE}.html` },
  portee:
    "Cours de la liste « Courses given in English » de l'ETSIT (licence et masters en télécommunications, signal, biomédical, neurotechnologie), décrits d'après le guide d'apprentissage lié (2025-2026 le plus souvent).",
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const [diplome, niveau] of Object.entries(DIPLOMES)) {
      const url = `${BASE}/${diplome}.html`;
      const liste = await lire(url);
      for (const { guide, ...l } of lireListe(html(liste))) {
        if (cours.some((c) => c.code === l.code)) continue;
        const page = guide ? await lireOuRien(lire, guide) : null;
        // Quelques liens rendent une page d'erreur à la place du PDF.
        const lu = page && page.corps.subarray(0, 4).toString() === '%PDF' ? lireGuideUpm(await pagesPdf(page)) : null;
        cours.push({
          ...l,
          credits: l.credits ?? lu?.credits ?? null,
          heures: null,
          niveau,
          description: lu?.description ?? null,
          plan: lu?.plan ?? null,
          langues: ['en'],
          langueDescription: langueGuide(lu?.description ?? null),
          url: lu ? guide! : url,
          page: lu ? page! : liste,
        });
      }
    }
    return cours;
  },
};
export default lecteur;
