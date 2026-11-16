import type { CycleFilter, TermFilter } from '../../logic/coordination/selection';

/** Chemin de la page. */
export const COORDINATION_PATH = '/coordination';

/** Case de la matrice : un cours de Poly dans une université. */
export interface CellRef {
  sigle: string;
  universityId: string;
}

/**
 * Réglages communs de la page, gardés dans l’adresse pour qu’une vue se partage :
 * « #/coordination?trimestre=hiver&cycle=superieurs&cours=INF3710&universite=ntust-tw ».
 */
export interface CoordinationView {
  term: TermFilter;
  cycle: CycleFilter;
  /** Case dont le détail est ouvert, ou null. */
  cell: CellRef | null;
}

export const DEFAULT_VIEW: CoordinationView = { term: 'tous', cycle: 'tous', cell: null };

const TERM_PARAM: Record<Exclude<TermFilter, 'tous'>, string> = { automne: 'automne', hiver: 'hiver' };
const CYCLE_PARAM: Record<Exclude<CycleFilter, 'tous'>, string> = { undergrad: 'premier', grad: 'superieurs' };

function fromParam<T extends string>(table: Record<T, string>, value: string | null): T | null {
  const found = (Object.keys(table) as T[]).find((key) => table[key] === value);
  return found ?? null;
}

/** Réglages lus dans la requête ; une valeur inconnue garde la valeur par défaut. */
export function readView(query: URLSearchParams): CoordinationView {
  const sigle = query.get('cours')?.trim() ?? '';
  const universityId = query.get('universite')?.trim() ?? '';
  return {
    term: fromParam(TERM_PARAM, query.get('trimestre')) ?? 'tous',
    cycle: fromParam(CYCLE_PARAM, query.get('cycle')) ?? 'tous',
    cell: sigle && universityId ? { sigle, universityId } : null,
  };
}

/** Requête des réglages, sans les valeurs par défaut : « » pour la vue par défaut. */
export function viewQuery(view: CoordinationView): string {
  const query = new URLSearchParams();
  if (view.term !== 'tous') query.set('trimestre', TERM_PARAM[view.term]);
  if (view.cycle !== 'tous') query.set('cycle', CYCLE_PARAM[view.cycle]);
  if (view.cell) {
    query.set('cours', view.cell.sigle);
    query.set('universite', view.cell.universityId);
  }
  return query.toString();
}

/** Destination interne de la vue : « /coordination », avec sa requête s’il y en a une. */
export function viewHref(view: CoordinationView): string {
  const query = viewQuery(view);
  return query ? `${COORDINATION_PATH}?${query}` : COORDINATION_PATH;
}

export const sameCell = (a: CellRef | null, b: CellRef | null): boolean =>
  a === b || (a !== null && b !== null && a.sigle === b.sigle && a.universityId === b.universityId);

export const sameView = (a: CoordinationView, b: CoordinationView): boolean =>
  a.term === b.term && a.cycle === b.cycle && sameCell(a.cell, b.cell);

/** Clé d’une case : « INF3710|ntust-tw ». */
export const cellKey = (cell: CellRef): string => `${cell.sigle}|${cell.universityId}`;
