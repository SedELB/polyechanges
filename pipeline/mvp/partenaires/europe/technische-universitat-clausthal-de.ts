/**
 * TU Clausthal : les Modulhandbuch des masters Informatik (modules marqués « englisch ») et Intelligent Manufacturing.
 * Le titre tient dans deux colonnes (allemand et anglais) : la position des mots sépare les deux.
 */
import { getDocumentProxy } from 'unpdf';
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope, type Page } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.studiengaenge.tu-clausthal.de/fileadmin/Sites/Studiengaenge/Documents/Studiengaenge/Modulhandbuecher';
const GUIDES = [`${BASE}/Neu_in_2021-22/MHB_Informatik_M.Sc._2020_16_12_2021.pdf`, `${BASE}/Neu_in_2024-25/MHB_MSc_IM_2022_15_01_2025.pdf`];
const HORS = /project|thesis|seminar|marketing|fluid|geomatic|porous|adjustment|\bGIS\b|airport|flughafen|fahrzeug|vehicle development/i;
/** Le master en fabrication intelligente n'est lu que pour ses modules d'informatique, de données et d'automatisation. */
const INFORMATIQUE = /cyber|data|comput|software|learning|intelligen|robot|network|information|simulation|security|optimi|automat|embedded|signal|vision|digital/i;

/** Titres anglais, dans l'ordre des modules du guide. */
export async function lireTitres(corps: Buffer): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(corps));
  const titres: string[] = [];
  let colonne: { gauche: number; droite: number; anglaisAGauche: boolean | null } | null = null;
  let mots: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const lignes = new Map<number, { x: number; s: string }[]>();
    for (const i of items) {
      if (!('str' in i) || !i.str.trim()) continue;
      const y = Math.round(i.transform[5] as number);
      lignes.set(y, [...(lignes.get(y) ?? []), { x: i.transform[4] as number, s: i.str }]);
    }
    for (const [, l] of [...lignes].sort(([a], [b]) => b - a)) {
      l.sort((a, b) => a.x - b.x);
      const texte = normalizeText(l.map((i) => i.s).join(' '));
      if (/^1a?\s?\.\s*Modul(titel|e title)/i.test(texte)) {
        const b = l.find((i) => /^1b/.test(i.s.trim()));
        colonne = {
          gauche: l[0]!.x,
          droite: b?.x ?? Infinity,
          anglaisAGauche: b ? /1a\s?\.\s*Modultitel \(englisch\)/i.test(texte) : null,
        };
        mots = [];
      } else if (colonne && /^2\s?\.\s*(Verwendbarkeit|Usability)/i.test(texte)) {
        /** Le PDF coupe parfois la première lettre du mot ; certains titres répètent « Module ». */
        titres.push(normalizeText(mots.join(' ')).replace(/\b([B-HJ-Z]) (?=[a-z])/g, '$1').replace(/^Module /, ''));
        colonne = null;
      } else if (colonne) {
        const { droite, anglaisAGauche } = colonne;
        mots.push(...l.filter((i) => anglaisAGauche === null || (anglaisAGauche ? i.x < droite - 2 : i.x >= droite - 2)).map((i) => i.s));
      }
    }
  }
  return titres;
}

const ALLEMAND = / (der|die|das|und|von|werden|für|mit|sind|eine) /gi;
const ANGLAIS = / (the|of|and|are|for|with|to) /gi;
const langueTexte = (t: string): 'en' | 'autre' => {
  const s = ` ${t.replace(/\s+/g, '  ')} `;
  return (s.match(ALLEMAND)?.length ?? 0) > (s.match(ANGLAIS)?.length ?? 0) ? 'autre' : 'en';
};

/** Les modules du guide, sans les pieds de page. */
export function decouper(pages: string[][]): string[] {
  return pages
    .map((p) => p.join('\n'))
    .join('\n')
    .replace(/^(Modulhandbuch des Masterstudiengangs|Module handbook of the Master).*\n?|^Seite \d+ von \d+\n?/gm, '')
    .split(/^(?=1a?\s?\.\s*Modul(?:titel|e title))/m)
    .filter((m) => /^1a?\s?\.\s*Modul/.test(m));
}

function rubrique(module: string, debut: RegExp, fin: RegExp): string | null {
  const d = debut.exec(module);
  if (!d) return null;
  const reste = module.slice(d.index + d[0].length);
  const f = fin.exec(reste);
  return normalizeText((f ? reste.slice(0, f.index) : reste).replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')) || null;
}

export function lireFiche(module: string, titre: string): (CoursLuAsie & { langueDescription: 'en' | 'autre' }) | null {
  const langue = /7\.\s*(?:LP|ECTS)[\s\S]*?\n([\s\S]*?)\s(\d+) \[/.exec(module);
  /** « deutsch oder englisch » ne dit pas en quelle langue le module se donnera. */
  if (!langue || !/^\s*(englisch|english)\s*$/i.test(langue[1]!)) return null;
  const code = /\b([WS] \d{4})\b/.exec(module)?.[1];
  if (!titre || !code) return null;
  const heures = /(?:Summe|Sum):?\s*\d+\s+(\d+ h) \/ (\d+ h)/.exec(module);
  const contenu = rubrique(module, /19a\.\s*(?:Inhalte|Contents)/, /\n20a\./);
  const objectifs = rubrique(module, /10\.\s*(?:Lern-\/Qualifikationsziele des Moduls|Learning.*objectives of the module)/i, /\n(?:Lehrveranstaltungen|Courses)\n/);
  const description = contenu ?? objectifs;
  const langueDescription = langueTexte(description ?? '');
  return {
    code,
    titre,
    credits: Number(langue[2]),
    heures: heures ? `${heures[1]} de présence et ${heures[2]} de travail personnel au total` : null,
    niveau: 'cycles-superieurs',
    description,
    plan: contenu && objectifs && langueTexte(objectifs) === langueDescription ? objectifs : null,
    langueDescription,
  };
}

const lecteur: LecteurEurope = {
  universite: 'technische-universitat-clausthal-de',
  preuveLangue: { texte: 'Case « 6. Sprache / Language » de chaque module : « englisch » ou « English ».', url: GUIDES[0]! },
  portee:
    'Modules donnés en anglais des masters Informatik (règlement 2020) et Intelligent Manufacturing (partie informatique). Certaines descriptions sont en allemand ; ' +
    'les modules « deutsch oder englisch » manquent.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const [n, url] of GUIDES.entries()) {
      const page: Page = await lire(url);
      const titres = await lireTitres(page.corps);
      const modules = decouper(await pagesPdf(page));
      if (titres.length !== modules.length) throw new Error(`${url} : ${titres.length} titres pour ${modules.length} modules`);
      modules.forEach((module, i) => {
        const fiche = lireFiche(module, titres[i]!);
        if (!fiche || HORS.test(fiche.titre) || (n === 1 && !INFORMATIQUE.test(fiche.titre))) return;
        cours.push({ ...fiche, langues: ['en'], url, page });
      });
    }
    return cours;
  },
};

export default lecteur;
