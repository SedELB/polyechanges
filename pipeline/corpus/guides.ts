/** Les guides officiels en PDF : des fiches de cours à la suite, chacune avec son code et, souvent, des rubriques nommées. */
import { extractText, getDocumentProxy } from 'unpdf';

export const estPdf = (corps: Buffer): boolean => corps.subarray(0, 5).toString('latin1') === '%PDF-';

/** Les lignes de chaque page, dans l'ordre du document. */
export async function pagesDe(corps: Buffer): Promise<string[][]> {
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(corps), { verbosity: 0 }));
  return text.map((p) => p.split('\n').map((l) => l.replace(/[\u00a0\s]+/g, ' ').trim()).filter(Boolean));
}

/** Les lignes d'un paragraphe : un mot coupé en fin de ligne est recollé, un point de liste garde sa ligne. */
export const paragraphe = (lignes: readonly string[]): string =>
  lignes
    .map((l) => l.replace(/^[•●▪◦➢✓\uf0b7\uf0a7]\s*/, '- '))
    .reduce((t, l) => (t === '' ? l : /[a-z]-$/.test(t) && /^[a-z]/.test(l) ? t.slice(0, -1) + l : /^(?:- |\(?(?:\d{1,2}|[a-z]|[ivx]+)[.)] )/.test(l) ? `${t}\n${l}` : `${t} ${l}`), '')
    // « well- known » : le trait d'union d'origine, suivi d'une espace de mise en page.
    .replace(/(\p{L})- (?=\p{Ll})/gu, '$1-');

export interface Fiche<R extends string> {
  code: string;
  /** Ce qui suit le code sur sa ligne, puis les lignes avant la première rubrique. */
  tete: string[];
  rubriques: Partial<Record<R, string[]>>;
}

/**
 * Découpe un guide en fiches. `etiquettes` : comment une ligne ouvre une rubrique ; le reste de la ligne en fait partie.
 * `ouvre` : la rubrique où le code ouvre une fiche (« Course Code »).
 * Un code écrit dans les préalables d'un cours, ou dans une rubrique de `sansCode`, n'ouvre pas une nouvelle fiche.
 */
export function fichesDe<R extends string>(
  pages: readonly (readonly string[])[],
  { code, etiquettes, ignorer, sansCode = [], ouvre }: { code: RegExp; etiquettes: readonly (readonly [R, RegExp])[]; ignorer: RegExp; sansCode?: readonly R[]; ouvre?: R },
): Fiche<R>[] {
  const fiches: Fiche<R>[] = [];
  let fiche = null as Fiche<R> | null;
  let rubrique = null as R | null;
  for (const brute of pages.flat()) {
    const ligne = brute.trim();
    if (!ligne || ignorer.test(ligne)) continue;
    const e = etiquettes.find(([, r]) => r.test(ligne));
    const suite = e ? ligne.replace(e[1], '').replace(/^\s*[:*]\s*/, '').trim() : ligne;
    // « Course Code* KQX7002 » ouvre une fiche ; « Pre-requisite: KQX7002 » non.
    const debut = (e ? !ouvre || e[0] !== ouvre : rubrique && sansCode.includes(rubrique)) ? null : code.exec(suite);
    if (debut) {
      const c = debut[1]!.replace(/\s+/g, '');
      const reste = suite.slice(debut[0].length).trim();
      // Le même code répété en haut d'une page continue la même fiche.
      if (fiche?.code !== c) {
        fiche = { code: c, tete: reste ? [reste] : [], rubriques: {} };
        fiches.push(fiche);
        rubrique = null;
      }
      continue;
    }
    if (e) {
      rubrique = e[0];
      if (fiche && suite) (fiche.rubriques[rubrique] ??= []).push(suite);
      else if (fiche) fiche.rubriques[rubrique] ??= [];
    } else if (fiche) {
      if (rubrique) (fiche.rubriques[rubrique] ??= []).push(ligne);
      else fiche.tete.push(ligne);
    }
  }
  return fiches;
}

const MALAIS = new Set('dan yang di ini untuk kepada dalam dengan akan pelajar kursus adalah secara serta daripada oleh pada atau bagi kejuruteraan asas sistem kaedah juga dapat ialah antara seperti melalui terhadap tentang tiada'.split(' '));
const ANGLAIS = new Set('the of and to in is for with on will be this are by as that students course an at from or their a also able which can into introduction engineering none'.split(' '));
const mots = (l: string): string[] => l.toLowerCase().match(/[a-z]{2,}|\ba\b/g) ?? [];

/** Un guide écrit en malais et en anglais : le poids de chaque mot est appris du guide lui-même, à partir des petits mots des deux langues. */
export function separateurAnglais(pages: readonly (readonly string[])[]): { lignes: (l: readonly string[]) => string[]; titre: (t: string) => string } {
  const compte = new Map<string, [number, number]>();
  for (const l of pages.flat()) {
    const m = mots(l);
    const n = m.reduce((s, x) => s + (ANGLAIS.has(x) ? 1 : 0) - (MALAIS.has(x) ? 1 : 0), 0);
    if (Math.abs(n) < 2) continue;
    for (const x of m) {
      const c = compte.get(x) ?? [0, 0];
      c[n > 0 ? 0 : 1]++;
      compte.set(x, c);
    }
  }
  /** Positif : anglais ; négatif : malais. */
  const poids = (x: string): number => {
    if (ANGLAIS.has(x)) return 3;
    if (MALAIS.has(x)) return -3;
    const [a, m] = compte.get(x) ?? [0, 0];
    return Math.max(-2.5, Math.min(2.5, Math.log((a + 0.5) / (m + 0.5))));
  };
  const note = (l: string): number => Math.max(-8, Math.min(8, mots(l).reduce((s, x) => s + poids(x), 0)));
  return {
    /** Les deux langues se suivent par blocs : changer de langue coûte, pour qu'une ligne ambiguë reste avec ses voisines. */
    lignes: (l) => {
      const COUT = 4;
      let [a, m] = [0, 0];
      const choix: [boolean, boolean][] = [];
      for (const x of l) {
        const n = note(x);
        const [deA, deM] = [a >= m - COUT, m >= a - COUT];
        choix.push([deA, deM]);
        [a, m] = [(deA ? a : m - COUT) + n, (deM ? m : a - COUT) - n];
      }
      let anglais = a >= m;
      const garde: string[] = [];
      for (let i = l.length - 1; i >= 0; i--) {
        if (anglais) garde.unshift(l[i]!);
        anglais = anglais ? choix[i]![0] : !choix[i]![1];
      }
      return garde;
    },
    /** « Pengurusan Projek Project Management » : la fin anglaise. */
    titre: (t) => {
      const barre = t.split(/\s+\/\s*|\s*\/\s+/);
      if (barre.length === 2 && note(barre[0]!) < note(barre[1]!)) return barre[1]!.trim();
      const m = t.split(' ');
      const p = m.map((x) => mots(x).reduce((s, y) => s + poids(y), 0));
      let [coupe, meilleur] = [0, 0];
      for (let i = 1, s = 0; i < m.length; i++) {
        s -= p[i - 1]!;
        if (s > meilleur) [coupe, meilleur] = [i, s];
      }
      return m.slice(coupe).join(' ');
    },
  };
}
