import type { Exigence } from '../../../shared/mvp/index.js';

const SIGLE = /^(?:[A-Z]{3}\d{4}[A-Z]{0,2}|STG\d{2}-[A-Z]{3})$/;
const CREDITS = /^(\d+)\s*(?:cr\.?|crédits?)$/i;

/** Découpe au premier niveau (hors parenthèses) sur les séparateurs donnés. */
function decouper(texte: string, separateur: RegExp): string[] {
  const morceaux: string[] = [];
  let profondeur = 0;
  let courant = '';
  let i = 0;
  while (i < texte.length) {
    const c = texte[i];
    if (c === '(') profondeur++;
    if (c === ')') profondeur--;
    if (profondeur === 0) {
      const m = separateur.exec(texte.slice(i));
      if (m && m.index === 0) {
        morceaux.push(courant);
        courant = '';
        i += m[0].length;
        continue;
      }
    }
    courant += c;
    i++;
  }
  morceaux.push(courant);
  return morceaux.map((m) => m.trim()).filter((m) => m !== '');
}

const sansParentheses = (s: string): string => (s.startsWith('(') && s.endsWith(')') ? s.slice(1, -1).trim() : s);

/**
 * Lit une liste d'exigences écrite comme sur les grilles : « INF1015 et INF1600 », « MTH1007 ou MTH1008 »,
 * « INF3405 et 60 crédits », « 55 crédits ». « et » (ou une virgule) sépare des exigences toutes requises ; « ou »
 * sépare des sigles dont un seul suffit. Lève une erreur sur tout ce qui n'est ni un sigle ni un nombre de crédits :
 * une transcription ne doit rien contenir d'autre.
 */
export function lireExigences(texte: string | null): Exigence[] {
  if (texte === null || texte.trim() === '') return [];
  return decouper(texte, /^(?:,|\s+et\s+)/i).map((groupe): Exigence => {
    const g = sansParentheses(groupe);
    const credits = CREDITS.exec(g);
    if (credits) return { type: 'credits', credits: Number(credits[1]) };
    const sigles = decouper(g, /^\s+ou\s+/i).map(sansParentheses);
    for (const s of sigles) {
      if (!SIGLE.test(s)) throw new Error(`Exigence illisible : « ${s} » dans « ${texte} »`);
    }
    return { type: 'cours', sigles };
  });
}

/** Mentions de la page officielle qui ne changent pas l'exigence pour un étudiant du bac. */
const MENTIONS = [
  /\s*pour les étudiants (?:du|au|inscrits au) baccalaur[ée]a?[ét]\.?/gi,
  /\s*au baccalauréat/gi,
  /\s*réussis/gi,
  /\s*ou (?:l')?équivalents?/gi,
];

/**
 * Lit, au mieux, le texte « Préalables » ou « Corequis » de la page officielle (forme plus libre que les grilles).
 * Rend les exigences reconnues et les morceaux non lus, que le contrôle signale au lieu de les deviner.
 */
export function lireExigencesPage(texte: string): { exigences: Exigence[]; nonLu: string[] } {
  let t = texte.trim();
  if (t === '' || /^aucun\.?$/i.test(t)) return { exigences: [], nonLu: [] };
  for (const m of MENTIONS) t = t.replace(m, '');
  t = t.replace(/\s+OU\s+/g, ' ou ').replace(/\.$/, '').trim();
  const exigences: Exigence[] = [];
  const nonLu: string[] = [];
  for (const groupe of decouper(t, /^(?:,|\s+et\s+|\s*\+\s*)/i)) {
    try {
      exigences.push(...lireExigences(groupe));
    } catch {
      nonLu.push(groupe);
    }
  }
  return { exigences, nonLu };
}

/** Forme canonique d'une liste d'exigences, pour comparer deux sources (ordre indifférent). */
export function cleExigences(exigences: Exigence[]): string[] {
  return exigences
    .map((e) => (e.type === 'credits' ? `${e.credits} crédits` : [...e.sigles].sort().join(' ou ')))
    .sort();
}
