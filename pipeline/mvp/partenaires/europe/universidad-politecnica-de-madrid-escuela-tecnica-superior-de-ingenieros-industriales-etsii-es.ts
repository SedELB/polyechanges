/**
 * ETSII (UPM, Madrid) : la page « Docencia impartida en inglés » lie les guides d'apprentissage des cours en anglais.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueGuide, lireGuideUpm } from './upm.js';

const LISTE = 'https://www.industriales.upm.es/internacional/incoming/courses-taught-in-english/';
const DOMAINE =
  /program|comput|data|artificial|machine learning|deep|vision|network|cyber|software|electronic|digital|embedded|signal|DSP|control|robot|ROS|communication|information|algorithm|optimi[sz]|statisti|mathemat|numerical|nonlinear|reconfigurable|processing/i;
const HORS_SUJET = /power|energy|converter|rectifier|grid|manufactur|mechanic|chemi|fluid|thermal|vibration|seminar|seminario|pr[aá]cticas|thesis|management|polymer|nuclear/i;

export function lireListe(source: string): { code: string; titre: string; guide: string }[] {
  const $ = cheerio.load(source);
  const vus = new Map<string, { code: string; titre: string; guide: string }>();
  for (const a of $('a[href*="comun_gauss"]').toArray()) {
    const guide = $(a).attr('href')!;
    const [, code, titre] = /^(\d{8})\s*(.+)$/.exec(normalizeText($(a).text())) ?? [];
    if (code && !vus.has(code) && DOMAINE.test(titre!) && !HORS_SUJET.test(titre!)) vus.set(code, { code, titre: titre!.replace(/^\s*[–-]\s*(?:M\d\s*)?/, '').trim(), guide });
  }
  return [...vus.values()];
}

const lecteur: LecteurEurope = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es',
  preuveLangue: { texte: 'Docencia impartida en inglés (ETSII).', url: LISTE },
  portee:
    "Cours d'électronique, automatique, robotique, informatique et mathématiques de la page des cours en anglais, décrits d'après le guide lié (souvent 2022-2023 à 2024-2025).",
  async collecter(lire) {
    const liste = await lire(LISTE);
    const cours: CoursEurope[] = [];
    for (const { guide, ...l } of lireListe(html(liste))) {
      const page = await lireOuRien(lire, guide);
      const lu = page && page.corps.subarray(0, 4).toString() === '%PDF' ? lireGuideUpm(await pagesPdf(page)) : null;
      cours.push({
        ...l,
        credits: lu?.credits ?? null,
        heures: null,
        niveau: l.code.startsWith('53') ? 'cycles-superieurs' : 'premier-cycle',
        description: lu?.description ?? null,
        plan: lu?.plan ?? null,
        langues: ['en'],
        langueDescription: langueGuide(lu?.description ?? null),
        url: lu ? guide : LISTE,
        page: lu ? page! : liste,
      });
    }
    return cours;
  },
};
export default lecteur;
