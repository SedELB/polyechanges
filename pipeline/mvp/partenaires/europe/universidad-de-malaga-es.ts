/**
 * Université de Málaga, ETSI Informática : un guide PDF pour les étudiants en échange décrit tous les cours donnés en
 * anglais de l'année.
 */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';

const GUIDE = 'https://www.uma.es/media/files/ETSII_ErasmusGuide_2026-27.pdf';

export function lireGuide(pages: string[][]): { code: string; titre: string; credits: number | null; description: string | null; plan: string | null }[] {
  const t = pages.map((p) => p.join('\n')).join('\n').replace(/^\s*Course Syllabi\s*$\n?/gm, '');
  return t.split(/^CODE (?=\d)/m).slice(1).flatMap((bloc) => {
    const entre = (debut: RegExp, fin: RegExp): string | null => {
      const [, apres] = bloc.split(debut);
      return apres?.split(fin)[0]!.split('\n').map(normalizeText).filter(Boolean).join('\n') || null;
    };
    const code = /^\d+/.exec(bloc)![0];
    const titre = normalizeText(/^NAME (.+)$/m.exec(bloc)?.[1]?.replace(/\.\s*$/, '') ?? '');
    const credits = /^Credits (\d+(?:[.,]\d+)?)/m.exec(bloc)?.[1];
    if (!titre) return [];
    const description = entre(/^Course Specifications?\s*$/m, /^Objectives and [Cc]ontents|^Assessment/m);
    return [{
      code,
      titre,
      credits: credits ? Number(credits.replace(',', '.')) : null,
      // Les paragraphes sont coupés par la mise en page : on les recolle.
      description: description?.replace(/\n/g, ' ') ?? null,
      plan: entre(/^Objectives and [Cc]ontents\s*$/m, /^Assessment|^Lecturer/m)?.replace(/\n(?!\d|[•·-]|Contents)/g, ' ') ?? null,
    }];
  });
}

const lecteur: LecteurEurope = {
  universite: 'universidad-de-malaga-es',
  preuveLangue: { texte: 'You will find descriptions of all the courses taught in English at our School during the academic year 2026-2027.', url: GUIDE },
  portee: "Cours donnés en anglais à l'ETSI Informática (guide d'échange 2026-2027). Les autres écoles de l'université ne sont pas lues.",
  async collecter(lire) {
    const page = await lire(GUIDE);
    return lireGuide(await pagesPdf(page)).map(
      (c): CoursEurope => ({ ...c, heures: null, niveau: 'premier-cycle', langues: ['en'], langueDescription: 'en', url: GUIDE, page }),
    );
  },
};
export default lecteur;
