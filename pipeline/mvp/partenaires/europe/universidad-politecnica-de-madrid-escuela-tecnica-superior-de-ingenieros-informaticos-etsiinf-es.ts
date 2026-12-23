/**
 * ETSIINF (UPM, Madrid) : le plan d'études du master en génie logiciel (EMSE) lie les guides d'apprentissage 2026-2027
 * en anglais. Le site de l'école (fi.upm.es) refuse les robots.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import { langueGuide, lireGuideUpm } from './upm.js';

const PLAN = 'https://emse.fi.upm.es/master-oficial-en-ingenieria-del-software-emse-plan-de-estudios/';

export function lireListe(source: string): { code: string; titre: string; guide: string }[] {
  const $ = cheerio.load(source);
  const vus = new Map<string, { code: string; titre: string; guide: string }>();
  for (const a of $('a[href*="comun_gauss"]').toArray()) {
    const href = $(a).attr('href')!;
    const code = /_(\d{9})_EN_2026-27\.pdf$/.exec(href)?.[1];
    const titre = normalizeText($(a).text()).replace(/\s*\(\d+ ECTS\)$/, '');
    if (code && titre && !vus.has(code)) vus.set(code, { code, titre, guide: href.replace('upm.es//', 'upm.es/') });
  }
  return [...vus.values()];
}

const lecteur: LecteurEurope = {
  universite: 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es',
  preuveLangue: { texte: 'Rubrique « Language : English » de chaque guide d’apprentissage.', url: PLAN },
  portee:
    "Cours du master en génie logiciel (EMSE) dont le guide 2026-2027 dit « English ». Le catalogue d'échange et les autres diplômes (fi.upm.es, robots.txt) manquent.",
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const { guide, ...l } of lireListe(html(await lire(PLAN)))) {
      const page = await lireOuRien(lire, guide);
      if (!page || page.corps.subarray(0, 4).toString() !== '%PDF') continue;
      const { anglais, ...lu } = lireGuideUpm(await pagesPdf(page));
      if (!anglais) continue;
      cours.push({ ...l, ...lu, heures: null, niveau: 'cycles-superieurs', langues: ['en'], langueDescription: langueGuide(lu.description), url: guide, page });
    }
    return cours;
  },
};
export default lecteur;
