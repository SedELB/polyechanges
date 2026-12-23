/**
 * CentraleSupélec : les catalogues PDF de la spécialité Informatique du campus de Metz (trois années), un cours par
 * bloc « titre, responsable, Total, CODE back, rubriques ».
 */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope, type Page } from './modele.js';
import { langueTexte } from './telecom-paris-fr.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://spe-info.metz.centralesupelec.fr/pdfs';
const PROGRAMME = 'https://www.centralesupelec.fr/programmes/ingenieur-specialite-informatique';
/** Informatique, IA, mathématiques, signal et automatique ; sans projets, stages, langues, sports et sciences humaines. */
const RETENU = /^(3MD|SPM-(INF|MAT|SIC|AUT)-)/;

const ACCENTS: Record<string, string> = { '´': '\u0301', '`': '\u0300', 'ˆ': '\u0302', '¨': '\u0308' };

/** Le PDF (LaTeX) écrit les accents à part : « r´eguli`eres ». */
export const recoller = (t: string): string =>
  t
    .replace(/([´`ˆ¨])\s?([a-zA-Zı])/g, (_, a: string, l: string) => `${l === 'ı' ? 'i' : l}${ACCENTS[a]!}`)
    .replace(/c¸|¸c/g, 'ç')
    .normalize('NFC');

/** Titres de rubrique ; seuls « Description », « Content », « Learning outcomes » et les listes CM/TD/TP sont gardés. */
const RUBRIQUE = /^(Description|Content|Learning outcomes?|Means|Evaluation methods|Evaluated skills|External resources|Bibliography|Prerequisites?|Course supervisor|CM|TD|TP)\s*:\s*(.*)$/;

export interface Bloc extends CoursLuAsie {
  /** Numéro de la page du PDF où le cours commence. */
  numero: number;
}

export function lireCatalogue(pages: string[][], niveau: CoursLuAsie['niveau']): Bloc[] {
  // Les numéros de page, seuls sur leur ligne, sont retirés.
  const lignes = pages.flatMap((p, i) => p.map((l) => normalizeText(l)).filter((l) => l && !/^\d{1,3}$/.test(l)).map((l) => ({ l, numero: i + 1 })));
  // Table des matières : « CODE ECTS Titre heures ».
  const ects = new Map<string, number>();
  for (const { l } of lignes) {
    const m = /^(\S+) (\d+(?:\.\d)?) .+ \d+\.\d h$/.exec(l);
    if (m) ects.set(m[1]!, Number(m[2]));
  }
  const debuts = lignes.flatMap((x, i) => (x.l.startsWith('Course supervisor:') ? [i - 1] : []));
  return debuts.flatMap((debut, n) => {
    const bloc = lignes.slice(debut, debuts[n + 1] ?? lignes.length);
    const retour = bloc.findIndex((x) => / back$/.test(x.l));
    if (retour < 0) return [];
    const code = bloc[retour]!.l.replace(/ back$/, '');
    const total = bloc.slice(1, retour).map((x) => x.l).join(' ');
    const rubriques = new Map<string, string[]>();
    let courante: string[] = [];
    for (const { l } of bloc.slice(retour + 1)) {
      // Titre du semestre qui suit.
      if (/^Semester \d+$/.test(l)) break;
      const m = RUBRIQUE.exec(l);
      if (m) {
        courante = [];
        rubriques.set(m[1]!.replace(/s$/, ''), courante);
        if (m[2]) courante.push(m[2]);
      } else courante.push(l);
    }
    const texte = (nom: string): string =>
      normalizeText(recoller((rubriques.get(nom) ?? []).join('\n').replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2').replace(/https?:\/\/\S+|\S+@\S+/g, '')));
    const description = normalizeText(`${texte('Description')} ${texte('Content')}`);
    const listes = ['CM', 'TD', 'TP'].flatMap((r) => (texte(r) ? [`${r}: ${texte(r)}`] : []));
    const plan = normalizeText([texte('Learning outcome'), ...listes].join(' '));
    const heures = [['CM', 'de cours'], ['TD', 'de travaux dirigés'], ['TP', 'de laboratoire']].flatMap(([r, quoi]) => {
      const m = new RegExp(`\\b${r}: (\\d+(?:\\.\\d+)?) h`).exec(total);
      return m && Number(m[1]) > 0 ? [`${String(Number(m[1])).replace('.', ',')} h ${quoi}`] : [];
    });
    return [
      {
        code,
        titre: recoller(bloc[0]!.l),
        credits: ects.get(code) ?? null,
        heures: heures.length ? `${heures.join(', ')} au total` : null,
        niveau,
        description: description || plan || null,
        plan: description && plan ? plan : null,
        numero: bloc[0]!.numero,
      },
    ];
  });
}

const lecteur: LecteurEurope = {
  universite: 'centralesupelec-fr',
  preuveLangue: { texte: 'Ingénieur spécialité informatique (campus de Metz) : « Langue : Français »', url: PROGRAMME },
  portee:
    'Catalogues 2026-2027 de la spécialité Informatique du campus de Metz (1re à 3e année), décrits en anglais ; ' +
    'le catalogue du cursus généraliste de Paris-Saclay n’a pas été lu.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const [annee, niveau] of [['1A', 'premier-cycle'], ['2A', 'cycles-superieurs'], ['3A', 'cycles-superieurs']] as const) {
      const url = `${BASE}/catalog-info-${annee}-en.pdf`;
      const page: Page = await lire(url);
      for (const { numero, ...c } of lireCatalogue(await pagesPdf(page), niveau)) {
        if (!RETENU.test(c.code)) continue;
        cours.push({ ...c, langues: ['fr'], langueDescription: langueTexte(c.description ?? ''), url: `${url}#page=${numero}`, page });
      }
    }
    return cours;
  },
};

export default lecteur;
