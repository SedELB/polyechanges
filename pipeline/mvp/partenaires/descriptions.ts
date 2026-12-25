import { HANGUL } from '../../collect/merge.js';
import { parseCatalogue } from '../../readers/snu-kr-catalog.js';

/**
 * Lecteurs des pages officielles qui publient la description des cours des universités partenaires. Chaque lecteur
 * rend, par code de cours tel que publié, le texte de la description (et le plan de cours s'il y en a un), sans rien
 * reformuler. Les lignes viennent de `snapshotText` (texte de la copie brute, une ligne par bloc).
 */
export interface DescriptionLue {
  code: string;
  texte: string;
  /** Plan ou programme des séances, s'il est publié à part ; `null` sinon. */
  plan: string | null;
}

const espaces = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Une description utile : au moins quelques mots, pas un simple point. */
const utile = (s: string): boolean => espaces(s).length >= 20;

/**
 * Tableaux de Korea University (« Course No. | Course Name | … | Description » ou « Section | Course No. | Course
 * Name | Syllabus ») : la cellule de code (« KECE 205 » ou « MATH161 ») est suivie du titre, puis des crédits
 * éventuels (« 3(4) »), puis de la description.
 */
export function lireTableauKorea(lignes: readonly string[]): DescriptionLue[] {
  const lus: DescriptionLue[] = [];
  for (const ligne of lignes) {
    const cellules = ligne.split(' | ').map((c) => c.trim());
    const i = cellules.findIndex((c) => /^[A-Z]{4}\s?\d{3}[A-Z]?$/.test(c));
    if (i < 0) continue;
    // Les crédits (« 3(4) ») et les notes d'inscription (« ※ Must complete … ») ne sont pas des descriptions.
    const reste = cellules
      .slice(i + 2)
      .filter((c) => !/^\d+(\.\d+)?\(\d+(\.\d+)?\)$/.test(c) && !c.startsWith('※'));
    const texte = espaces(reste.join(' '));
    if (utile(texte)) lus.push({ code: cellules[i].replace(/\s/g, ''), texte, plan: null });
  }
  return lus;
}

/** Texte entre l'en-tête de section qui répond à `debut` et le suivant qui répond à `fin`. */
function section(lignes: readonly string[], debut: RegExp, fin: RegExp): string {
  const i = lignes.findIndex((l) => debut.test(l));
  if (i < 0) return '';
  const j = lignes.findIndex((l, k) => k > i && fin.test(l));
  return espaces(lignes.slice(i + 1, j < 0 ? undefined : j).join('\n'));
}

/**
 * Fiche de cours (« 강의계획서 ») de POSTECH : « 3. 강의목표 » (objectifs) est la description, « 8. 강의진도계획 »
 * (programme des séances) le plan. Les coordonnées de l'enseignant (section 2) ne sont jamais lues. `null` si la
 * fiche n'est pas celle du code attendu ou si ses objectifs sont vides.
 */
export function lireFichePostech(code: string, lignes: readonly string[]): DescriptionLue | null {
  const titre = lignes.find((l) => /강의계획서|course syllabus/i.test(l)) ?? '';
  if (!titre.includes(`(${code}-`)) return null;
  const texte = section(lignes, /^3\.\s*(강의목표|Course Objectives)/i, /^4\.\s/);
  const plan = section(lignes, /^8\.\s*(강의진도계획|Course Schedule)/i, /^9\.\s/);
  if (!utile(texte)) return null;
  return { code, texte, plan: utile(plan) ? plan : null };
}

export interface FicheSnuCse {
  code: string;
  credits: number;
  ko: { name: string; description: string; classification: string };
  en: { name: string; description: string };
}

const CHAINE = '"((?:[^"\\\\]|\\\\.)*)"';
const BLOC = `(?:\\$R\\[\\d+\\]=)?\\{name:${CHAINE},description:${CHAINE},classification:${CHAINE}\\}`;
const FICHE_SNU_CSE = new RegExp(`code:${CHAINE},credit:(\\d+),grade:\\d+,studentType:"\\w+",ko:${BLOC},en:${BLOC}`, 'g');
const chaine = (s: string): string => JSON.parse(`"${s}"`) as string;

/** Données des pages « Courses » du département d'informatique de SNU (incluses dans la page, en coréen et en anglais). */
export function lireFichesSnuCse(html: string): FicheSnuCse[] {
  const fiches: FicheSnuCse[] = [];
  for (const m of html.matchAll(FICHE_SNU_CSE)) {
    fiches.push({
      code: chaine(m[1]),
      credits: Number(m[2]),
      ko: { name: chaine(m[3]), description: chaine(m[4]), classification: chaine(m[5]) },
      en: { name: chaine(m[6]), description: chaine(m[7]) },
    });
  }
  return fiches;
}

/** Numéro de cours de SNU : « 430.534A », « 4190.571 », « M2608.000300 », « F31.113 ». */
const CODE_SNU = String.raw`(M\d{4}\.\d{6}|F\d{2}\.\d{3}[A-Z]?|\d{3,4}\.\d{3}[A-Z]?)`;
const TITRE_ECE = new RegExp(String.raw`\s?` + CODE_SNU + '↑ Top$');
/**
 * Cycles supérieurs : le code suit le titre sans espace (« Circuits430.534A », « EngineeringM2608.000300 »), titre
 * numéroté compris (« Advanced Electromagnetics 1430.734 » : cours 430.734).
 */
const EN_LIGNE_ECE = new RegExp(String.raw`(?<=[A-Za-z)]|\s\d)` + CODE_SNU + String.raw`(?:\s+(\S.*))?$`);

/**
 * Pages « Curriculum » du département de génie électrique et informatique de SNU. Premier cycle : « <titre>
 * <code>↑ Top », puis une ligne de description quand le département en publie une. Cycles supérieurs :
 * « <domaine> | <titre><code> <description> », la description absente quand le département n'en publie pas.
 */
export function lireCurriculumSnuEce(lignes: readonly string[]): DescriptionLue[] {
  const lus: DescriptionLue[] = [];
  lignes.forEach((ligne, i) => {
    const m = ligne.match(TITRE_ECE);
    if (m) {
      const suivante = lignes[i + 1] ?? '';
      const autreCours = TITRE_ECE.test(suivante) || EN_LIGNE_ECE.test(suivante);
      if (!autreCours && utile(suivante)) lus.push({ code: m[1], texte: espaces(suivante), plan: null });
      return;
    }
    const n = ligne.match(EN_LIGNE_ECE);
    if (n?.[2] && utile(n[2])) lus.push({ code: n[1], texte: espaces(n[2]), plan: null });
  });
  return lus;
}

/** Catalogues PDF 2020 des départements de SNU : description anglaise (lecteur du catalogue déjà utilisé pour l'informatique). */
export function lireCatalogueSnu(pages: string[][]): DescriptionLue[] {
  return parseCatalogue(pages)
    .filter((e) => utile(e.description))
    .map((e) => ({ code: e.code, texte: e.description, plan: null }));
}

/** Langue d'une description : « ko » dès qu'elle contient du hangul, « en » sinon. */
export const langue = (texte: string): 'ko' | 'en' => (HANGUL.test(texte) ? 'ko' : 'en');

const SINOGRAMMES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
/** Avec la ponctuation chinoise qui les entoure. */
const SUITE_CHINOISE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]+/gu;
const latines = (t: string): number => t.match(/[A-Za-z]/g)?.length ?? 0;

/** Langue d'un texte : l'anglais, sauf s'il reste du coréen ou du chinois. */
export const langueDe = (texte: string): 'ko' | 'zh' | 'en' => (SINOGRAMMES.test(texte) ? 'zh' : langue(texte));

/**
 * Texte publié en chinois et en anglais (Taïwan) : garde l'anglais, seul lu par le critère. Une ligne surtout chinoise
 * part ; dans les autres, seuls les mots chinois partent. `null` : pas assez d'anglais pour décrire le cours.
 */
export function partieAnglaise(texte: string): string | null {
  if (!SINOGRAMMES.test(texte)) return texte.trim();
  const lignes = texte.split(/\r?\n/).flatMap((l) => {
    const chinois = l.match(new RegExp(SINOGRAMMES, 'gu'))?.length ?? 0;
    // Un sinogramme vaut environ un mot, donc plusieurs lettres.
    if (chinois * 3 > latines(l)) return [];
    const net = l.replace(SUITE_CHINOISE, ' ').replace(/\(\s*\)|\[\s*\]/g, '').replace(/[ \t]+/g, ' ').trim();
    return latines(net) > 0 ? [net] : [];
  });
  const anglais = lignes.join('\n');
  return latines(anglais) >= 80 ? anglais : null;
}
