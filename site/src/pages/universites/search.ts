import type { University } from '../../../../shared/types';
import { programList } from '../../logic/universities/stats';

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

/** Libellé publié par MoveOn pour le programme de génie logiciel, sous sa forme de recherche. */
const SOFTWARE_PROGRAM = foldText('Génie logiciel');

/**
 * Vrai si la liste « Programmes de génie offerts (à titre indicatif) » publiée pour l’entente contient « Génie
 * logiciel » mot pour mot (aux accents et à la casse près) ; une liste non publiée donne faux.
 */
export function offersSoftware(university: University): boolean {
  return programList(university).some((program) => foldText(program) === SOFTWARE_PROGRAM);
}
