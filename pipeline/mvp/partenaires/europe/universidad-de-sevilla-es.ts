/**
 * Université de Séville, ETSI (écoles d'ingénieurs) : une liste PDF donne les codes des cours en anglais 2026-2027, la
 * page des programmes publie en anglais le contenu et le détail de chacun. L'école d'informatique liste ses cours sans
 * code, et www.us.es/estudiar est interdit par son robots.txt.
 */
import * as cheerio from 'cheerio';
import { html, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';

const LISTE = 'https://etsi.us.es/sites/default/files/2026-03/listado-asignaturas-en-ingles_2026-27jjmf20260311.pdf';
const PROGRAMMES = 'https://etsi.us.es/en/utils/docencia/consultas_academicas/programas_asignaturas.php?idioma=en';
const DOMAINE =
  /program|comput|data|artificial|machine learning|learning|vision|network|internet|cyber|security|software|electronic|microelectronic|microprocessor|digital|signal|control|robot|communication|telecom|information|algorithm|optimi[sz]|statistic|mathematic|probabilit|numerical|embedded|multimedia|image/i;
const HORS_SUJET = /thesis|internship|power|energy|environment|chemi|fluid|aircraft|thermal|manufactur|biomedical material/i;

export interface FicheSeville {
  code: string;
  titre: string;
  /** « Bachelor's Degree in Telecommunications Engineering » */
  diplome: string;
  description: string | null;
  plan: string | null;
}

export function lireProgrammes(source: string): FicheSeville[] {
  const $ = cheerio.load(source.replace(/<br\s*\/?>/gi, '\n'));
  return $('#tabla_registros tbody tr')
    .toArray()
    .flatMap((tr) => {
      const td = $(tr).children('td');
      const [, titre, code] = /^(.*)\((\d{7,8})\)$/.exec(normalizeText(td.eq(1).text())) ?? [];
      if (!code) return [];
      const texte = (i: number): string | null =>
        td.eq(i).text().split('\n').map(normalizeText).filter(Boolean).join('\n').replace(/\S+@\S+/g, '') || null;
      return [{ code, titre: normalizeText(titre!), diplome: normalizeText(td.eq(0).text()).replace(/(?:\s*\([A-Z]?\d+\))+$/, ''), description: texte(4), plan: texte(5) }];
    });
}

const lecteur: LecteurEurope = {
  universite: 'universidad-de-sevilla-es',
  preuveLangue: { texte: 'Courses in English for 2026/27 (Jefatura de Estudios, ETSI).', url: LISTE },
  portee:
    "Cours d'électronique, télécommunications, signal, commande, informatique et mathématiques de la liste 2026-2027 de l'ETSI. L'école d'informatique (ETSII) manque : sa liste n'a ni code ni description accessible (robots.txt).",
  async collecter(lire) {
    const codes = new Set((await pagesPdf(await lire(LISTE))).flat().join(' ').match(/\b\d{7,8}\b/g));
    const page = await lire(PROGRAMMES);
    const cours: CoursEurope[] = [];
    for (const f of lireProgrammes(html(page))) {
      if (!codes.has(f.code) || !DOMAINE.test(f.titre) || HORS_SUJET.test(f.titre)) continue;
      cours.push({
        ...f,
        credits: null,
        heures: null,
        niveau: f.code.length === 7 ? 'premier-cycle' : 'cycles-superieurs',
        langues: ['en'],
        langueDescription: 'en',
        url: PROGRAMMES,
        page,
      });
    }
    return cours;
  },
};
export default lecteur;
