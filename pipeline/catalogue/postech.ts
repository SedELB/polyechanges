import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import { snapshotText } from '../provenance/snapshotText.js';
import { chargeDe, type Collecteur, completer, coursLu, net, ouNul, type Page, sourceDe } from './commun.js';
import type { CoursLu } from './modele.js';

export const UNIVERSITE = 'postech-kr';

const GUIDE = 'https://www.postech.ac.kr/_res/postech/eng/etc/';
/** Guides officiels 2026 (version 3.0 du 3 septembre 2026), liés depuis postech.ac.kr/eng/academics/curriculum_guide.do. */
export const GUIDES = [
  { url: `${GUIDE}1-1.%20(EN)%20UG%202026%20curriculum_v.3.0_20260903.pdf`, niveau: 'premier-cycle' },
  { url: `${GUIDE}3-1.%20(EN)%20GR%202026%20curriculum_v.3.0_20260903.pdf`, niveau: 'cycles-superieurs' },
] as const;

const DEPARTEMENTS = [
  { nom: 'Department of Computer Science and Engineering', prefixe: 'CSED', departement: 'informatique' },
  { nom: 'Department of Electronics and Electrical Engineering', prefixe: 'EECE', departement: 'genie-electrique' },
  { nom: 'Department of Electrical Engineering', prefixe: 'EECE', departement: 'genie-electrique' },
  { nom: 'Undergraduate Program – COSS-NGS', prefixe: 'DISU', departement: 'genie-electrique' },
] as const;

/** Catégories de la liste générale des cours, selon la légende du guide. */
const TYPES = {
  BER: { original: 'Basic Education Requirements', fr: 'Base obligatoire' },
  BEE: { original: 'Basic Education Electives', fr: 'Base au choix' },
  MR: { original: 'Major Requirements', fr: 'Spécialité obligatoire' },
  DME: { original: 'Designated Major Electives', fr: 'Spécialité au choix, liste désignée' },
  ME: { original: 'Major Electives', fr: 'Spécialité au choix' },
} as const;

/** Le guide place sous EECE750A la phrase du mémoire de maîtrise (UNIV699) : ce n'est pas sa description. */
const DESCRIPTION_D_UN_AUTRE_COURS = new Set(['EECE750A-Z']);

const CODE = String.raw`[A-Z]{3,4}\d{3}[A-Z]?(?:[–/-][A-Z](?![A-Z\d]))?[ⅠⅡI]*`;
/** « CSED331 – Algorithms ···· (3-0-3)Recommended Prerequisite: … », « CSED515 Machine Learning (3-0-3) », « UNIV699 … (1-9) ». */
const TETE = new RegExp(
  String.raw`^(${CODE}(?:\s?/\s?${CODE}|\s?\(${CODE}\))*)\s*[–-]?\s*(\S.*?)\s*·*\s*\((\d+(?:\.\d+)?-\d+(?:\.\d+)?-\d+(?:\.\d+)?|\d+[-~]\d+|[^()]*[Cc]redits?[^()]*)\)\s*(.*)$`,
);
const PREALABLES = /^(Recommended )?Pre-?requisites?\s*:\s*(.*)$/i;
const ENTETE_DE_TABLEAU = /^(Major )?Category Course (Code Course )?Title/;
const FIN = /^(\[ ?(Common Subjects|Free Elective) ?\]|\d+\. Interdisciplinary Minor)/;

/** « CSED233 (Data Structures), MATH120 (Applied Linear Algebra) » ; une virgule entre parenthèses ne sépare rien. */
export function prealablesDe(texte: string): CoursLu['prealables'] {
  if (/^(varies|depends)\b/i.test(texte)) return [];
  return texte
    .replace(/\)\s+(?=[A-Z]{4}\d{3})/g, '), ')
    .split(/,\s*(?![^(]*\))/)
    .map((t) => net(t).replace(/\.$/, ''))
    .filter(Boolean)
    .map((t) => {
      const m = /^([A-Z][A-Za-z]{2,3}\d{3}[A-Z]?)\s*\(?(.+?)\)?$/.exec(t);
      return m ? { code: m[1]!.toUpperCase(), titre: m[2]! } : { code: null, titre: t };
    });
}

/** Recolle un mot composé coupé en fin de ligne : « wave- » + « guides ». */
const recoller = (lignes: readonly string[]) => net(lignes.reduce((t, l) => (/\w-$/.test(t) ? t + l : `${t} ${l}`), ''));

/** Section d'un département, sans les en-têtes de page, du titre `debut` au titre `fin`. */
function sectionDe(pages: readonly (readonly string[])[], nom: string, titre: RegExp, suivant: RegExp): string[] {
  const lignes: string[] = [];
  for (const page of pages) {
    if (net(page[0] ?? '').replace(/^\d{4} /, '') !== nom) continue;
    const corps = page.slice(/^- \d+ -$/.test(page[1] ?? '') ? 2 : 1);
    // Le texte d'un tableau placé au-dessus de la section est rendu à la fin de la page : ce n'est pas une description.
    const debut = corps.findIndex((l) => titre.test(l));
    const tableau = debut < 0 ? -1 : corps.findIndex((l, i) => i > debut && ENTETE_DE_TABLEAU.test(l) && titre.source.includes('Description'));
    lignes.push(...(tableau < 0 ? corps : corps.slice(0, tableau)));
  }
  const debut = lignes.findIndex((l) => titre.test(l));
  if (debut < 0) return [];
  const fin = lignes.findIndex((l, i) => i > debut && suivant.test(l));
  return lignes.slice(debut + 1, fin < 0 ? undefined : fin);
}

/** « MR », puis les cours obligatoires, puis « ME », etc. Clé : le code sans sa lettre (« CSED499 »). */
function typesDe(lignes: readonly string[]): Map<string, CoursLu['type']> {
  const types = new Map<string, CoursLu['type']>();
  let courant: CoursLu['type'] = null;
  for (const l of lignes) {
    const m = /^(?:(BER|BEE|MR|DME|ME)\b\s*)?(.*)$/.exec(l)!;
    if (m[1]) courant = { ...TYPES[m[1] as keyof typeof TYPES] };
    for (const code of /^(?:\w+\.)?((?:[A-Z]{4}\d{3}[A-Z/]*)+)/.exec(m[2]!)?.[1]?.match(/[A-Z]{4}\d{3}/g) ?? []) {
      if (!types.has(code)) types.set(code, courant);
    }
  }
  return types;
}

/** Tous les cours décrits par les deux départements dans un guide (texte du PDF, une liste de lignes par page). */
export function lireGuide(pages: readonly (readonly string[])[], page: Page, niveau: CoursLu['niveau']): CoursLu[] {
  const lus: CoursLu[] = [];
  for (const { nom, prefixe, departement } of DEPARTEMENTS) {
    const lignes = sectionDe(pages, nom, /^\d+\. Course Description/, FIN);
    const types = typesDe(sectionDe(pages, nom, /^\d+\. Comprehensive List of Major Courses/, /^\d+\. /));
    const tetes = lignes.flatMap((l, i) => (TETE.test(l) ? [i] : []));
    tetes.forEach((debut, n) => {
      const [, codes, titre, charge, suite] = TETE.exec(lignes[debut]!)!;
      const corps = lignes.slice(debut + 1, tetes[n + 1]);
      if (suite) corps.unshift(suite);
      const cours = coursLu({
        universite: UNIVERSITE,
        departement,
        code: '',
        niveau,
        titre: net(titre!),
        ...chargeDe(charge!),
        source: sourceDe(page),
      });
      const m = PREALABLES.exec(corps[0] ?? '');
      if (m) {
        let texte = m[2]!;
        corps.shift();
        // La liste continue sur la ligne suivante : virgule, « and » ou parenthèse ouverte, et une ligne courte.
        const ouverte = () => /(,|\band|\bor)$/.test(texte) || texte.lastIndexOf('(') > texte.lastIndexOf(')');
        while (corps[0] && ouverte() && corps[0].length < 60 && !corps[0].endsWith('.')) texte += ` ${corps.shift()}`;
        cours[m[1] ? 'recommandes' : 'prealables'] = prealablesDe(texte);
      }
      const tous = codes!.replace(')', '').split(/[/(](?=[A-Z]{3})/).map((c) => net(c).replace(/[–/]/, '-').replace('Ⅰ', 'I').replace('Ⅱ', 'II'));
      const code = tous.find((c) => c.startsWith(prefixe));
      if (!code) return; // Cours d'un autre département, listé à la fin de la section.
      cours.code = code;
      cours._id = `${UNIVERSITE}:${code}`;
      cours.autresCodes = tous.filter((c) => c !== code);
      cours.type = types.get(code.slice(0, 7)) ?? null;
      cours.description = DESCRIPTION_D_UN_AUTRE_COURS.has(code) ? null : ouNul(recoller(corps));
      lus.push(cours);
    });
  }
  return lus;
}

/** Listes de session : sujets d'un cours général (« CSED490H ») que les guides ne nomment pas. Pas les maths. */
export function departementDe(code: string): CoursLu['departement'] | null {
  if (code.startsWith('CSED')) return 'informatique';
  return /^(EECE|DISU)/.test(code) ? 'genie-electrique' : null;
}

export const collecterPostech: Collecteur = async (lire) => {
  const lus: CoursLu[] = [];
  for (const { url, niveau } of GUIDES) {
    const page = await lire(url);
    lus.push(...lireGuide(await snapshotText(page.corps, page.contentType), page, niveau));
  }
  const collecte = lireCollecte(`data/mvp/cours-hotes/${UNIVERSITE}.json`);
  // Programme interuniversitaire en semi-conducteurs (DISU) : seulement les cours que le site compare déjà et que le
  // département n'a pas sous son propre code (« EECE231/DISU231 »).
  const duSite = new Set(collecte.cours.map((c) => c.code));
  const croises = new Set(lus.flatMap((c) => c.autresCodes));
  const gardes = lus.filter((c) => !c.code.startsWith('DISU') || (duSite.has(c.code) && !croises.has(c.code)));
  return completer(gardes, collecte, departementDe);
};
