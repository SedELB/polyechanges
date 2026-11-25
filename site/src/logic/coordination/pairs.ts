import type { HostCourseOut, MatchOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, HostTerm, Level, Workload } from '../../../../shared/types';
import {
  LEVEL_RANK,
  compareCandidates,
  compareCodes,
  compareCountries,
  compareUniversities,
  selectMatches,
  type CycleFilter,
  type SelectedMatch,
  type TermFilter,
} from './selection';

/** Ligne du tableau des paires : une correspondance, à plat. */
export interface PairRow {
  polySigle: string;
  polyTitle: string;
  polyCredits: number;
  universityId: string;
  universityName: string;
  countryCode: CountryCode;
  hostCourseId: number;
  hostCode: string;
  hostTitle: string;
  hostCredits: number | null;
  hostCycle: HostCourseOut['level'];
  hostTerms: HostTerm[];
  /** Trimestre non publié par l'université. */
  termUnknown: boolean;
  level: Level;
  contentScore: number;
  workload: Workload;
  textUsed: MatchOut['textUsed'];
  /** Notions de la grille trouvées dans le cours d'accueil. */
  notionsFound: number;
  /** Notions de la grille du cours de Poly. */
  notionsTotal: number;
  /** Page du cours d'accueil. */
  sourceUrl: string;
  /** Collecte du cours d'accueil. */
  collectedAt: string;
}

/** Filtres du tableau, tous facultatifs ; une liste vide ne filtre pas. */
export interface PairFilters {
  sigles?: readonly string[];
  universityIds?: readonly string[];
  countryCodes?: readonly CountryCode[];
  levels?: readonly Level[];
  workloads?: readonly Workload[];
  /** `tous` par défaut. */
  term?: TermFilter;
  /** `tous` par défaut. */
  cycle?: CycleFilter;
  /** Texte cherché dans les codes et les titres, sans tenir compte des accents ni de la casse. */
  query?: string;
}

/**
 * Texte comparable sans accents ni casse : « Énergie » et « energie » se confondent. Ligatures œ et æ, apostrophes
 * typographiques, caractères de pleine chasse et espaces sont aussi uniformisés.
 */
export function foldText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valeur gardée par un filtre de liste ; une liste vide ou absente garde tout. */
function among<T>(values: readonly T[] | undefined): (value: T) => boolean {
  if (values === undefined || values.length === 0) return () => true;
  const kept = new Set(values);
  return (value) => kept.has(value);
}

function matchesFilters(filters: PairFilters): (s: SelectedMatch) => boolean {
  const sigle = among(filters.sigles);
  const universityId = among(filters.universityIds);
  const country = among(filters.countryCodes);
  const level = among(filters.levels);
  const workload = among(filters.workloads);
  const needle = foldText(filters.query ?? '');
  return ({ candidate: { match, course }, poly, university }) =>
    sigle(poly.sigle) &&
    universityId(university.id) &&
    country(university.countryCode) &&
    level(match.level) &&
    workload(match.workload) &&
    (needle === '' || [poly.sigle, poly.title, course.code, course.title].some((text) => foldText(text).includes(needle)));
}

/** Ordre par défaut : sigle, niveau décroissant, contenu couvert décroissant, université (pays puis nom), code. */
function compareSelected(a: SelectedMatch, b: SelectedMatch): number {
  return (
    compareCodes(a.poly.sigle, b.poly.sigle) ||
    LEVEL_RANK[b.candidate.match.level] - LEVEL_RANK[a.candidate.match.level] ||
    b.candidate.match.contentScore - a.candidate.match.contentScore ||
    compareUniversities(a.university, b.university) ||
    compareCandidates(a.candidate, b.candidate)
  );
}

function toRow({ candidate: { match, course, termUnknown }, poly, university }: SelectedMatch): PairRow {
  return {
    polySigle: poly.sigle,
    polyTitle: poly.title,
    polyCredits: poly.credits,
    universityId: university.id,
    universityName: university.name,
    countryCode: university.countryCode,
    hostCourseId: course.id,
    hostCode: course.code,
    hostTitle: course.title,
    hostCredits: course.credits,
    hostCycle: course.level,
    hostTerms: [...course.terms],
    termUnknown,
    level: match.level,
    contentScore: match.contentScore,
    workload: match.workload,
    textUsed: match.textUsed,
    notionsFound: match.notionsFound.length,
    notionsTotal: match.notionsFound.length + match.notionsMissing.length,
    sourceUrl: course.sourceUrl,
    collectedAt: course.collectedAt,
  };
}

/**
 * Une ligne par correspondance qui passe les filtres, sans attribution exclusive (comme la matrice de couverture).
 * Trimestre et cycle suivent les règles de la matrice : un cours sans trimestre publié est gardé et signalé.
 */
export function pairRows(data: SiteData, filters: PairFilters = {}): PairRow[] {
  return selectMatches(data, { term: filters.term ?? 'tous', cycle: filters.cycle ?? 'tous' })
    .filter(matchesFilters(filters))
    .sort(compareSelected)
    .map(toRow);
}

export type PairSortKey = keyof PairRow;
export type SortDirection = 'asc' | 'desc';

const collator = new Intl.Collator('fr', { numeric: true });

type Compare = (a: PairRow, b: PairRow) => number;
const byText = (get: (row: PairRow) => string): Compare => (a, b) => collator.compare(get(a), get(b));
const byNumber = (get: (row: PairRow) => number): Compare => (a, b) => get(a) - get(b);

/** Charge, de la moins favorable à la plus favorable. */
const WORKLOAD_RANK: Record<Workload, number> = { inconnue: 0, trop_legere: 1, trop_lourde: 2, conforme: 3 };
/** Texte comparé, du plus pauvre au plus riche. */
const TEXT_RANK: Record<MatchOut['textUsed'], number> = { titre: 0, description: 1, 'description+plan': 2 };
const CYCLE_RANK: Record<HostCourseOut['level'], number> = { undergrad: 0, grad: 1 };
/** Non publié, automne, printemps, puis les deux. */
const termsRank = (terms: readonly HostTerm[]): number => (terms.includes('fall') ? 1 : 0) + (terms.includes('spring') ? 2 : 0);

/** Ordre croissant de chaque colonne. */
const COMPARE: Record<PairSortKey, Compare> = {
  polySigle: byText((r) => r.polySigle),
  polyTitle: byText((r) => r.polyTitle),
  polyCredits: byNumber((r) => r.polyCredits),
  universityId: byText((r) => r.universityId),
  universityName: byText((r) => r.universityName),
  countryCode: (a, b) => compareCountries(a.countryCode, b.countryCode),
  hostCourseId: byNumber((r) => r.hostCourseId),
  hostCode: byText((r) => r.hostCode),
  hostTitle: byText((r) => r.hostTitle),
  hostCredits: byNumber((r) => r.hostCredits ?? 0),
  hostCycle: byNumber((r) => CYCLE_RANK[r.hostCycle]),
  hostTerms: byNumber((r) => termsRank(r.hostTerms)),
  termUnknown: byNumber((r) => Number(r.termUnknown)),
  level: byNumber((r) => LEVEL_RANK[r.level]),
  contentScore: byNumber((r) => r.contentScore),
  workload: byNumber((r) => WORKLOAD_RANK[r.workload]),
  textUsed: byNumber((r) => TEXT_RANK[r.textUsed]),
  notionsFound: byNumber((r) => r.notionsFound),
  notionsTotal: byNumber((r) => r.notionsTotal),
  sourceUrl: byText((r) => r.sourceUrl),
  // Horodatages ISO : l'ordre des caractères est l'ordre chronologique.
  collectedAt: (a, b) => compareCodes(a.collectedAt, b.collectedAt),
};

/**
 * Lignes triées sur une colonne, sans modifier `rows`. Tri stable : à égalité, l'ordre reçu est gardé, dans les deux
 * sens. Textes en ordre français ; niveau élevée > moyenne > faible ; charge conforme > trop lourde > trop légère >
 * inconnue ; texte comparé description et plan > description > titre ; cycle 1er cycle < cycles supérieurs ;
 * trimestres non publié < automne < printemps < les deux. Crédits d'accueil absents toujours en dernier.
 */
export function sortRows(rows: readonly PairRow[], key: PairSortKey, direction: SortDirection): PairRow[] {
  const compare = COMPARE[key];
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === 'hostCredits' && (a.hostCredits === null || b.hostCredits === null)) {
      return Number(a.hostCredits === null) - Number(b.hostCredits === null);
    }
    return sign * compare(a, b);
  });
}
