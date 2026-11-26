import type { University } from '../../../../shared/types';
import { offersSoftware } from '../../pages/universites/search';

/*
 * Filtres sur les faits de l'entente publiés par MoveOn (texte libre, tel quel). Chaque filtre suit une règle écrite
 * ici et testée ; un fait non publié, ou dont le texte ne suit pas la règle, ne passe jamais le filtre : rien n'est
 * deviné.
 */

export type ExchangeFilterKey = 'logiciel' | 'places' | 'candidatures' | 'moyenne';

export type ExchangeFilters = Readonly<Record<ExchangeFilterKey, boolean>>;

export const NO_EXCHANGE_FILTERS: ExchangeFilters = { logiciel: false, places: false, candidatures: false, moyenne: false };

/** Plus grand nombre de candidatures de « Peu de candidatures », pour la dernière année publiée. */
export const FEW_APPLICATIONS = 2;
/** Moyenne requise la plus haute (sur 4) gardée par le filtre « moyenne ». */
export const MAX_GPA = 2.5;

/** Vrai si MoveOn publie des places et ne dit pas « aucune place » (« Aucune place restante pour 2026-2027 »). */
export function hasPlacesLeft(u: University): boolean {
  const text = u.exchange?.places?.trim() ?? '';
  return text !== '' && !/aucune place/i.test(text);
}

/**
 * Nombre de candidatures de la dernière année publiée : « 1 candidature (2025-2026) ; 5 candidatures (2026-2027) »
 * donne 5 ; un nombre seul (« 1 ») est repris tel quel. null si non publié ou illisible (« n/a »).
 */
export function latestApplications(u: University): number | null {
  const text = u.exchange?.applications?.trim() ?? '';
  if (/^\d+$/.test(text)) return Number(text);
  let latest: { year: number; count: number } | null = null;
  for (const m of text.matchAll(/(\d+)\s*candidatures?\s*\((\d{4})\s*[-/]\s*\d{2,4}\)/gi)) {
    const year = Number(m[2]);
    if (latest === null || year > latest.year) latest = { year, count: Number(m[1]) };
  }
  return latest?.count ?? null;
}

/** Moyenne requise sur 4 : « 2.5/4 », « 2,5/4.0 », « 3/4 », « 2.5 ». null si non publiée ou écrite autrement. */
export function requiredGpa(u: University): number | null {
  const text = u.exchange?.gpa?.trim() ?? '';
  const m = /^(\d(?:[.,]\d+)?)\s*(?:\/\s*4(?:[.,]0+)?)?$/.exec(text);
  if (!m) return null;
  const value = Number(m[1]!.replace(',', '.'));
  return value <= 4 ? value : null;
}

export interface ExchangeFilterDef {
  key: ExchangeFilterKey;
  /** Texte du bouton. */
  label: string;
  /** Fin de la phrase de résultat : « 12 universités avec des places restantes ». */
  phrase: string;
  test: (u: University) => boolean;
}

export const EXCHANGE_FILTERS: readonly ExchangeFilterDef[] = [
  { key: 'logiciel', label: 'Génie logiciel offert', phrase: 'offrant le génie logiciel', test: offersSoftware },
  { key: 'places', label: 'Places restantes', phrase: 'avec des places restantes', test: hasPlacesLeft },
  {
    key: 'candidatures',
    label: `${FEW_APPLICATIONS} candidatures au plus`,
    phrase: `avec ${FEW_APPLICATIONS} candidatures au plus`,
    test: (u) => {
      const n = latestApplications(u);
      return n !== null && n <= FEW_APPLICATIONS;
    },
  },
  {
    key: 'moyenne',
    label: 'Moyenne requise de 2,5 au plus',
    phrase: 'demandant une moyenne de 2,5 au plus',
    test: (u) => {
      const gpa = requiredGpa(u);
      return gpa !== null && gpa <= MAX_GPA;
    },
  },
];

/** Note sous les filtres : d'où viennent les faits et ce que fait un fait non publié. */
export const EXCHANGE_FILTERS_NOTE =
  'Selon les faits de l’entente publiés dans MoveOn (programmes à titre indicatif, places, candidatures de la dernière année publiée, moyenne sur 4). Une université dont le fait n’est pas publié n’est pas gardée.';

/** Vrai si l'université passe tous les filtres actifs. */
export function matchesExchangeFilters(u: University, filters: ExchangeFilters): boolean {
  return EXCHANGE_FILTERS.every((f) => !filters[f.key] || f.test(u));
}

export const anyExchangeFilter = (filters: ExchangeFilters): boolean => EXCHANGE_FILTERS.some((f) => filters[f.key]);

/** Phrase des filtres actifs, dans l'ordre : « offrant le génie logiciel, avec des places restantes ». */
export function exchangeFiltersPhrase(filters: ExchangeFilters): string {
  return EXCHANGE_FILTERS.filter((f) => filters[f.key])
    .map((f) => f.phrase)
    .join(', ');
}

/**
 * Paramètres d'adresse des filtres : `programme=logiciel` (comme avant), `places=oui`, `candidatures=peu`,
 * `moyenne=2.5`.
 */
const PARAMS: Record<ExchangeFilterKey, [name: string, value: string]> = {
  logiciel: ['programme', 'logiciel'],
  places: ['places', 'oui'],
  candidatures: ['candidatures', 'peu'],
  moyenne: ['moyenne', '2.5'],
};

export function readExchangeFilters(query: URLSearchParams): ExchangeFilters {
  const entries = (Object.keys(PARAMS) as ExchangeFilterKey[]).map((key) => [key, query.get(PARAMS[key][0]) === PARAMS[key][1]]);
  return Object.fromEntries(entries) as ExchangeFilters;
}

export function writeExchangeFilters(params: URLSearchParams, filters: ExchangeFilters): void {
  for (const key of Object.keys(PARAMS) as ExchangeFilterKey[]) if (filters[key]) params.set(PARAMS[key][0], PARAMS[key][1]);
}
