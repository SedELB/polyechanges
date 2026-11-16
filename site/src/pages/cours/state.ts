import type { CountryCode, HostTerm } from '../../../../shared/types';
import { normalizeText, type Cycle, type ExplorerIndex, type ExplorerQuery } from '../../logic/explorer/search';
import { TERM_MAP } from '../../logic/rank';

/** Adresse de la page. */
export const COURS_PATH = '/cours';

/** Paramètres de l’adresse : « #/cours?q=…&pays=TW&pays=JP&universite=…&cycle=…&trimestre=…&desc=1&corr=1 ». */
export const PARAMS = {
  text: 'q',
  country: 'pays',
  university: 'universite',
  cycle: 'cycle',
  term: 'trimestre',
  withDescription: 'desc',
  withMatches: 'corr',
} as const;

/** Une recherche telle que la page la garde dans l’adresse. */
export interface ExplorerState {
  /** Texte cherché, espaces superflus retirés. */
  text: string;
  /** Pays cochés, sans doublon, dans l’ordre des codes ; aucun : tous les pays. */
  countryCodes: CountryCode[];
  /** Université choisie ; toujours d’un des pays cochés, s’il y en a. */
  universityId: string | null;
  cycle: 'tous' | Cycle;
  term: 'tous' | HostTerm;
  withDescription: boolean;
  withMatches: boolean;
}

export const INITIAL_STATE: ExplorerState = {
  text: '',
  countryCodes: [],
  universityId: null,
  cycle: 'tous',
  term: 'tous',
  withDescription: false,
  withMatches: false,
};

export const COUNTRY_CODES: readonly CountryCode[] = ['CN', 'JP', 'KR', 'TW'];

/** Valeurs écrites dans l’adresse, en français. */
const CYCLE_VALUE: Record<Cycle, string> = { undergrad: 'premier', grad: 'superieurs' };
const TERM_VALUE: Record<HostTerm, string> = { fall: 'automne', spring: 'printemps' };

/** Valeurs lues, sans accents ni casse : celles qu’écrit la page, et les codes des données. */
const CYCLE_OF: Record<string, Cycle> = {
  premier: 'undergrad',
  '1er': 'undergrad',
  undergrad: 'undergrad',
  superieurs: 'grad',
  superieur: 'grad',
  grad: 'grad',
};
/** Un départ à l’hiver à Poly correspond au trimestre de printemps de l’université d’accueil (TERM_MAP). */
const TERM_OF: Record<string, HostTerm> = { ...TERM_MAP, printemps: 'spring', fall: 'fall', spring: 'spring' };
const YES = new Set(['1', 'oui', 'true']);

/** Texte tel qu’il est cherché et partagé : espaces consécutifs réduits à un seul et retirés aux bouts. */
export function canonicalText(text: string): string {
  return text.replace(/\s+/gu, ' ').trim();
}

const isCountry = (value: string): value is CountryCode => (COUNTRY_CODES as readonly string[]).includes(value);

/**
 * Recherche cohérente avec les données : pays connus, triés et sans doublon ; université connue et d’un des pays
 * cochés (sinon retirée) ; texte sans espaces superflus.
 */
export function normalizeState(state: ExplorerState, index: ExplorerIndex): ExplorerState {
  const countryCodes = [...new Set(state.countryCodes)].filter(isCountry).sort();
  const university = state.universityId === null ? undefined : index.universityById.get(state.universityId);
  const keepUniversity = university !== undefined && (countryCodes.length === 0 || countryCodes.includes(university.countryCode));
  return { ...state, text: canonicalText(state.text), countryCodes, universityId: keepUniversity ? university.id : null };
}

const folded = (value: string | null): string => normalizeText(value ?? '');

/**
 * Lit la recherche dans les paramètres de l’adresse. Une valeur inconnue est ignorée ; plusieurs pays s’écrivent
 * `pays=TW&pays=JP` (ou `pays=TW,JP`).
 */
export function parseState(params: URLSearchParams, index: ExplorerIndex): ExplorerState {
  const countryCodes = params
    .getAll(PARAMS.country)
    .flatMap((value) => value.split(','))
    .map((value) => value.trim().toUpperCase())
    .filter(isCountry);
  return normalizeState(
    {
      text: params.get(PARAMS.text) ?? '',
      countryCodes,
      universityId: folded(params.get(PARAMS.university)) || null,
      cycle: CYCLE_OF[folded(params.get(PARAMS.cycle))] ?? 'tous',
      term: TERM_OF[folded(params.get(PARAMS.term))] ?? 'tous',
      withDescription: YES.has(folded(params.get(PARAMS.withDescription))),
      withMatches: YES.has(folded(params.get(PARAMS.withMatches))),
    },
    index,
  );
}

/** Paramètres de l’adresse d’une recherche, sans les valeurs par défaut ; chaîne vide pour la recherche initiale. */
export function serializeState(state: ExplorerState): string {
  const params = new URLSearchParams();
  const text = canonicalText(state.text);
  if (text) params.set(PARAMS.text, text);
  for (const code of [...new Set(state.countryCodes)].sort()) params.append(PARAMS.country, code);
  if (state.universityId) params.set(PARAMS.university, state.universityId);
  if (state.cycle !== 'tous') params.set(PARAMS.cycle, CYCLE_VALUE[state.cycle]);
  if (state.term !== 'tous') params.set(PARAMS.term, TERM_VALUE[state.term]);
  if (state.withDescription) params.set(PARAMS.withDescription, '1');
  if (state.withMatches) params.set(PARAMS.withMatches, '1');
  return params.toString();
}

/** Destination interne d’une recherche : « /cours » ou « /cours?q=… ». */
export function hrefOf(state: ExplorerState): string {
  const query = serializeState(state);
  return query ? `${COURS_PATH}?${query}` : COURS_PATH;
}

/** Ce que reçoit la recherche (logic/explorer). */
export function toExplorerQuery(state: ExplorerState): ExplorerQuery {
  return {
    text: state.text,
    countryCodes: state.countryCodes,
    universityIds: state.universityId ? [state.universityId] : [],
    cycle: state.cycle,
    term: state.term,
    withDescription: state.withDescription,
    withMatches: state.withMatches,
  };
}

/** Nombre de filtres choisis (le texte n’en est pas un ; chaque pays coché compte). */
export function activeFilterCount(state: ExplorerState): number {
  return (
    state.countryCodes.length +
    Number(state.universityId !== null) +
    Number(state.cycle !== 'tous') +
    Number(state.term !== 'tous') +
    Number(state.withDescription) +
    Number(state.withMatches)
  );
}

/** La même recherche, sans aucun filtre. */
export function withoutFilters(state: ExplorerState): ExplorerState {
  return { ...INITIAL_STATE, text: state.text };
}
