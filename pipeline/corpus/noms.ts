/** Les professeurs publiés par une université : ils servent à retirer leurs noms des textes de tous les cours, pas seulement des leurs. */
import { ouvrirCopies } from './copies.js';
import type { Cours } from './modele.js';
import { motifsDesNoms, NOM_RETIRE, separerNoms } from './nettoyage.js';
import { universite } from './registre.js';

export interface NomsConnus {
  ko: ReadonlySet<string>;
  /** Les noms en caractères chinois (« 王小明 », « 見本一郎 »), sans espace. */
  han: ReadonlySet<string>;
  /** Le nom en lettres nues (« myeongsookang ») → le nom publié. */
  en: ReadonlyMap<string, string>;
}

const nu = (t: string): string => t.toLowerCase().replace(/[^a-z]/g, '');

export function indexer(noms: Iterable<string>): NomsConnus {
  const tous = [...new Set([...noms].flatMap(separerNoms))];
  const en = new Map<string, string>();
  for (const n of tous.filter((n) => /^[A-Za-z][A-Za-z ,.'-]{6,}$/.test(n) && /[\s,]/.test(n))) {
    const mots = n.split(/[\s,]+/).filter(Boolean);
    for (const cle of [mots.join(''), [...mots.slice(1), mots[0]].join('')]) if (nu(cle).length >= 8) en.set(nu(cle), n);
  }
  const han = tous.map((n) => n.replace(/[\s・]/g, '')).filter((n) => /^\p{Script=Han}[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々]{2,4}$/u.test(n));
  return { han: new Set(han), ko: new Set(tous.filter((n) => /^[가-힣]{3}$/.test(n))), en };
}

/** Lit les noms dans les copies locales, qui ne quittent pas cette machine. */
export function professeursDe(id: string): string[] {
  const copies = ouvrirCopies(id);
  try {
    return [...new Set(universite(id).professeurs?.(copies) ?? [])];
  } finally {
    copies.fermer();
  }
}
export const nomsPublies = (id: string): NomsConnus => indexer(professeursDe(id));

const NOM_KO = /(?<![가-힣])[가-힣]{3}(?=\s*(?:교수|강사|박사|조교|선생|대면|연구원|팀장|CTO|CEO)|\s*[(（][^)\n]*(?:교수|대학|연구|전자|포스텍|카이스트))/g;

/** Les noms connus présents dans un texte, avec leur place. */
export function trouverNoms(texte: string, noms: NomsConnus): { nom: string; place: number }[] {
  const trouves: { nom: string; place: number }[] = [];
  if (noms.en.size)
    for (const m of texte.matchAll(/(?:[A-Z][A-Za-z'-]*[\s,.]+){1,12}[A-Z][A-Za-z'-]*/g)) {
      const mots = m[0].split(/[\s,.]+/).filter(Boolean);
      for (let i = 0; i < mots.length; i++)
        for (let j = i + 2; j <= Math.min(mots.length, i + 4); j++) {
          const nom = noms.en.get(nu(mots.slice(i, j).join('')));
          if (nom) trouves.push({ nom, place: m.index });
        }
    }
  for (const m of texte.matchAll(NOM_KO)) if (noms.ko.has(m[0])) trouves.push({ nom: m[0], place: m.index });
  if (noms.han.size)
    for (const m of texte.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々]{3,}(?:[ \u3000・][\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々]{1,4}(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]))?|\p{Script=Han}{1,3}[ \u3000]\p{Script=Han}[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]{0,3}/gu)) {
      const suite = m[0].replace(/[\s・]/g, '');
      for (let i = 0; i <= suite.length - 3; i++) for (let n = 5; n >= 3; n--) if (noms.han.has(suite.slice(i, i + n)) && i + n <= suite.length) trouves.push({ nom: suite.slice(i, i + n), place: m.index });
    }
  return trouves;
}

export function retirerConnus(texte: string, noms: NomsConnus): string {
  let t = texte;
  for (const motif of motifsDesNoms(new Set(trouverNoms(texte, noms).map((x) => x.nom)))) t = t.replace(motif, NOM_RETIRE);
  return t;
}

/** Tous les textes d'un cours, sauf les manuels, qui gardent leurs auteurs. */
export function sansNomsConnus(c: Cours, noms: NomsConnus): Cours {
  return {
    ...c,
    textes: c.textes.map((t) => (t.nature === 'manuels' ? t : { ...t, texte: retirerConnus(t.texte, noms) })),
    semaines: c.semaines.map((s) => ({ ...s, texte: retirerConnus(s.texte, noms) })),
    evaluations: c.evaluations.map((e) => ({ ...e, element: retirerConnus(e.element, noms) })),
  };
}
