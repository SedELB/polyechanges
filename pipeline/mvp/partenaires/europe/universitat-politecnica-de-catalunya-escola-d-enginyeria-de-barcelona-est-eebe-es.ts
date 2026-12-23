/**
 * EEBE (UPC, Barcelone) : deux listes PDF (automne et printemps) des matières données en anglais. Les guides sont sur
 * www.upc.edu/content, que son robots.txt interdit : aucune description ni crédit.
 */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';

const BASE = 'https://eebe.upc.edu/ca/mobilitat/incoming/documentacio/';
const LISTES = ['en_academic-offer-autumn.pdf', 'courses-english_spring-semester.pdf'].map((f) => BASE + f);
const DOMAINE = /informatic|comput|programm|data|electronic|artificial|machine learning|deep learning|signal|robot|control system|network|digital|calculus|algebra|statistic|optimi[sz]ation|pattern/i;
const HORS_SUJET = /fluid|manufactur|biomedical systems/i;

export function lireListe(pages: string[][]): { code: string; titre: string; niveau: 'premier-cycle' | 'cycles-superieurs' }[] {
  return pages.flat().flatMap((ligne) => {
    const [, code, titre, niveau] = /^(\d{6}) (?:\d{3}[A-Z]{2}\d{3} |\S+ )(.+?) (BACHELOR|MASTER) ENGLISH/.exec(normalizeText(ligne)) ?? [];
    if (!code || !DOMAINE.test(titre!) || HORS_SUJET.test(titre!)) return [];
    return [{ code, titre: titre!, niveau: niveau === 'MASTER' ? ('cycles-superieurs' as const) : ('premier-cycle' as const) }];
  });
}

const lecteur: LecteurEurope = {
  universite: 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es',
  preuveLangue: { texte: 'International study offer at EEBE (2026-2027) — Subjects taught in English.', url: LISTES[0]! },
  portee: 'Matières informatiques, données, signal, robotique et mathématiques des listes en anglais 2026-2027. Aucune description (robots.txt de www.upc.edu).',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const url of LISTES) {
      const page = await lire(url);
      for (const c of lireListe(await pagesPdf(page))) {
        cours.push({ ...c, credits: null, heures: null, description: null, plan: null, langues: ['en'], langueDescription: 'autre', url, page });
      }
    }
    return cours;
  },
};
export default lecteur;
