/**
 * ICAI (Comillas, Madrid) : le tableau des cours offerts aux étudiants en échange donne la langue et lie chaque fiche du
 * dépôt institutionnel, qui contient le guide en PDF.
 */
import * as cheerio from 'cheerio';
import { html, lireOuRien, normalizeText, pagesPdf, type CoursEurope, type LecteurEurope, type Lire, type Page } from './modele.js';

const LISTE = 'https://apps.icai.comillas.edu/exchange/';
const DEPOT = 'https://repositorio.comillas.edu';
const DOMAINE =
  /program|comput|data|artificial|machine learning|deep|vision|language models|llm|mlops|network|cyber|cloud|internet of things|electronic|digital|signal|control|robot|communication|telecom|microprocessor|algorithm|optimi[sz]ation|operations research|statistic|linear algebra|numerical|calculus|differential|information tech|reinforcement/i;
const HORS_SUJET = /personal|culture|power|energy|3d engineering|critical thinking|project management and|research project/i;

export interface LigneIcai {
  code: string;
  titre: string;
  credits: number | null;
  niveau: 'premier-cycle' | 'cycles-superieurs';
  url: string;
}

export function lireListe(source: string): LigneIcai[] {
  const $ = cheerio.load(source);
  return $('tr')
    .toArray()
    .flatMap((tr) => {
      const c = (nom: string): string => normalizeText($(tr).find(`td.col-${nom}`).text());
      const url = $(tr).find('td.col-subject a').attr('href');
      const [code, titre] = [c('code'), c('subject')];
      if (!url || !code || !/English/i.test(c('language')) || !DOMAINE.test(titre) || HORS_SUJET.test(titre)) return [];
      const niveau = c('type') === 'Master' ? ('cycles-superieurs' as const) : ('premier-cycle' as const);
      return [{ code, titre, credits: Number(c('ects').replace(',', '.')) || null, niveau, url }];
    });
}

/** Guide en anglais, ou `null` s'il est en espagnol ou d'un autre gabarit. */
export function lireGuide(pages: string[][]): { description: string | null; plan: string | null } | null {
  // En-tête répété à chaque page, selon l'un des deux gabarits.
  const t = pages
    .map((p) => p.join('\n'))
    .join('\n')
    .replace(/(?:\d+ of \d+\s*\n\s*)?(?:COURSE SYLLABUS|Syllabus)\s*\n\s*20\d\d ?- ?20\d\d\s*\n?/g, '');
  if (!/GENERAL INFORMATION/.test(t)) return null;
  const bloc = (r: RegExp): string | null => {
    const lu = (r.exec(t)?.[1] ?? '').split('\n').map(normalizeText).filter(Boolean).join('\n');
    return lu.replace(/\S+@\S+/g, '') || null;
  };
  const resume =
    bloc(/\nCourse overview([^]*?)\n\s*Teacher Information/) ??
    bloc(/\nContextualization of the (?:course|subject)\s*\n(?:\s*Contribution to the professional profile[^\n]*\n)?([^]*?)\n\s*Prerequisites/);
  const plan = bloc(/\n(?:Course contents|CONTENTS)\s*\n(?:\s*Contents\s*\n)?([^]*?)\n\s*(?:TEACHING METHODOLOGY|EVALUATION AND)/);
  const net = resume?.replace(/^(?:(?:Prerequisites|Contribution to the professional profile of the degree)\s*\n)+/, '');
  // Sans présentation, le contenu en tient lieu.
  return net ? { description: net.replace(/\n/g, ' '), plan } : { description: plan, plan: null };
}

/** Le premier guide en anglais lié par la fiche du dépôt. */
async function guide(lire: Lire, fiche: Page): Promise<(NonNullable<ReturnType<typeof lireGuide>> & { page: Page }) | null> {
  for (const lien of new Set(html(fiche).match(/\/bitstreams\/[a-f0-9-]+\/download/g))) {
    const page = await lireOuRien(lire, `${DEPOT}${lien}`);
    if (!page || page.corps.subarray(0, 4).toString() !== '%PDF') continue;
    const lu = lireGuide(await pagesPdf(page));
    if (lu) return { ...lu, page };
  }
  return null;
}

const lecteur: LecteurEurope = {
  universite: 'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es',
  preuveLangue: { texte: 'Colonne « Language(s) » du tableau « International offer » d’ICAI.', url: LISTE },
  portee:
    "Cours d'informatique, électronique, signal, télécommunications et mathématiques offerts en anglais (ou bilingues) aux étudiants en échange. Guide 2026-2027, sinon 2025-2026 ; sans guide en anglais, le cours reste sans description.",
  async collecter(lire) {
    const liste = await lire(LISTE);
    const cours: CoursEurope[] = [];
    for (const l of lireListe(html(liste))) {
      const fiche = await lireOuRien(lire, l.url);
      let lu = fiche && (await guide(lire, fiche));
      // Sans guide pour l'année, la fiche renvoie à celui de l'année précédente.
      if (!lu) {
        const avant = await lireOuRien(lire, l.url.replace('c=2027', 'c=2026'));
        lu = avant && (await guide(lire, avant));
      }
      cours.push({
        ...l,
        heures: null,
        description: lu?.description ?? null,
        plan: lu?.plan ?? null,
        langues: ['en'],
        langueDescription: lu ? 'en' : 'autre',
        page: lu ? lu.page : liste,
      });
    }
    return cours;
  },
};
export default lecteur;
