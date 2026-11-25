import type { University } from '../../../../shared/types';

/**
 * Texte ramené à sa forme de recherche : sans accents ni casse, la ponctuation devenue espace (« Yang-Ming » et
 * « yang ming » se valent, « Tōhoku » et « tohoku » aussi).
 */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Mots d’une recherche, chacun sous sa forme de recherche ; aucun pour une recherche vide. */
export function searchTerms(query: string): string[] {
  const folded = foldText(query);
  return folded === '' ? [] : folded.split(' ');
}

/**
 * Vrai si chaque mot de la recherche se trouve dans le nom de l’université, son nom dans MoveON ou sa ville, dans
 * n’importe quel ordre ; une recherche vide garde toutes les universités.
 */
export function matchesSearch(university: University, terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = ` ${foldText(`${university.name} ${university.moveOnName} ${university.city}`)} `;
  return terms.every((term) => haystack.includes(term));
}
