import { highlightRanges } from '../../logic/explorer/search';

/** Au-delà de ce rang, le premier mot trouvé risque de tomber hors des deux lignes visibles d’une description. */
export const FAR_MATCH = 80;
/** Contexte gardé avant le premier mot trouvé, au plus, quand l’extrait ne part pas du début. */
export const CONTEXT_BEFORE = 40;
export const ELLIPSIS = '…';

export interface Excerpt {
  /** Texte à afficher replié : la description, ou sa fin précédée de « … ». */
  text: string;
  /** Vrai si le début de la description est omis. */
  cut: boolean;
}

const SPACE = /\s/u;

/**
 * Extrait d’une description pour l’affichage replié (deux lignes) : si le premier mot cherché est loin du début,
 * l’extrait commence au début d’un mot, peu avant lui, précédé de « … » ; sinon, la description entière.
 */
export function excerptAround(text: string, tokens: readonly string[]): Excerpt {
  const first = highlightRanges(text, tokens)[0];
  if (!first || first[0] <= FAR_MATCH) return { text, cut: false };
  const matchStart = first[0];
  let start = matchStart;
  // Premier début de mot après la limite du contexte ; sans espace (chinois, japonais), le mot trouvé lui-même.
  for (let i = Math.max(0, matchStart - CONTEXT_BEFORE); i < matchStart; i++) {
    if (SPACE.test(text[i]!)) {
      start = i + 1;
      while (start < matchStart && SPACE.test(text[start]!)) start++;
      break;
    }
  }
  return { text: `${ELLIPSIS}${text.slice(start)}`, cut: true };
}
