/** TU Darmstadt : les Modulhandbuch en anglais des masters en informatique et en IA (PDF, langue indiquée par module). */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const ORDNUNGEN = 'https://www.informatik.tu-darmstadt.de/media/informatik/fb20_studium/formulare_und_dokumente/ordnungen';
const GUIDES = [
  `${ORDNUNGEN}/ordnungen_cs/pruefungsordnungen_cs_2023/2023_05_11_MHB_MSC_CS.en.pdf`,
  `${ORDNUNGEN}/ordnungen_aiml/pruefungsordnung_aim_2023/modulhandbuch_m_sc_artificial_intelligence_and_machine_learning_po_2023.en.pdf`,
];
const HORS = /seminar|\blab\b|practical|project|thesis|internship/i;

export function decouper(pages: string[][]): string[] {
  /** Chaque page finit par son numéro. */
  return pages
    .map((p) => (/^\d+$/.test(p.at(-1) ?? '') ? p.slice(0, -1) : p).join('\n'))
    .join('\n')
    .split(/^Module name$/m)
    .slice(1);
}

/** Texte d'une rubrique numérotée ; les mots coupés en fin de ligne sont recollés, les listes gardées en une ligne. */
function rubrique(module: string, debut: RegExp, fin: RegExp): string | null {
  const d = debut.exec(module);
  if (!d) return null;
  const reste = module.slice(d.index + d[0].length);
  const f = fin.exec(reste);
  return normalizeText((f ? reste.slice(0, f.index) : reste).replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')) || null;
}

export function lireFiche(module: string, hors = HORS): CoursLuAsie | null {
  /** Seulement « English » : un module « German/English » ne dit pas en quelle langue il se donnera. */
  if (!/^Language[^\n]*\nEnglish(?![/a-z])/m.test(module)) return null;
  const titre = normalizeText(module.slice(0, module.indexOf('Module nr.')));
  const entete = /\n(\d\d-[0-9A-Za-z]{2}-[0-9A-Za-z]{4}(?:\/\d+)?) (\d+(?:[.,]\d)?) CP/.exec(module);
  if (!titre || !entete || hors.test(titre)) return null;
  const cours = /Teaching form[\s\S]*?(?=\n2 Teaching content)/.exec(module)?.[0] ?? '';
  const formes = normalizeText(cours.replace(/\n/g, ' '));
  if (hors === HORS && /\b(Seminar|Project|Internship) \d+$/.test(formes)) return null;
  const parSemaine = (cours.match(/\b\d\d-\d\d-\d{4}-\w\w\b/g)?.length === 1 && /\n(\d{1,2})$/.exec(cours.trimEnd())?.[1]) || null;
  const contenu = rubrique(module, /^2 Teaching content$/m, /^3 Learning objectives$/m);
  const objectifs = rubrique(module, /^3 Learning objectives$/m, /^4 Prerequisite/m);
  return {
    code: entete[1]!,
    titre,
    credits: Number(entete[2]!.replace(',', '.')),
    heures: parSemaine ? `${parSemaine} h par semaine` : null,
    niveau: 'cycles-superieurs',
    description: contenu ?? objectifs,
    plan: contenu ? objectifs : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'technische-universitat-darmstadt-de',
  preuveLangue: { texte: 'Case « Language » de chaque module du Modulhandbuch : « English ».', url: GUIDES[0]! },
  portee:
    'Modulhandbuch 2023 (règlement en vigueur) des M.Sc. Computer Science et Artificial Intelligence and Machine Learning : les modules donnés en ' +
    'anglais seulement, sans séminaires, laboratoires ni projets. Les modules « German/English » manquent.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const url of GUIDES) {
      const page = await lire(url);
      for (const module of decouper(await pagesPdf(page))) {
        const fiche = lireFiche(module);
        if (fiche) cours.push({ ...fiche, langues: ['en'], langueDescription: 'en', url, page });
      }
    }
    return cours;
  },
};

export default lecteur;
