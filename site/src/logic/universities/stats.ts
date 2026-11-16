import type { HostCourseOut, MatchOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, Level, University } from '../../../../shared/types';
import type { RankedUniversity } from '../rank';

/** État du catalogue d'une université, tel que le classement le donne. */
export type UniversityStatus = RankedUniversity['status'];

/** Une paire de l'université : son cours d'accueil, le cours de Poly comparé et leur comparaison. */
export interface UniversityPair {
  match: MatchOut;
  course: HostCourseOut;
  poly: PolyCourseOut;
}

/** Chiffres d'une université partenaire, tirés de ses cours lus et de leurs paires. */
export interface UniversityStats {
  /** Cours d'accueil lus. */
  courses: number;
  /** Cours de 1er cycle. */
  undergrad: number;
  /** Cours des cycles supérieurs. */
  grad: number;
  /** Cours dont la description est publiée. */
  withDescription: number;
  /** Cours offerts à l'automne ; un cours offert aux deux trimestres compte aussi au printemps. */
  fall: number;
  /** Cours offerts au printemps. */
  spring: number;
  /** Cours sans trimestre publié. */
  termUnknown: number;
  /** Paires de ses cours, par niveau. */
  matches: Record<Level, number>;
  /** Sigles de Poly qui ont au moins une paire ici, sans doublon, triés. */
  polySiglesMatched: string[];
  /** Au plus `MAX_BEST_PAIRS` paires : niveau décroissant, contenu couvert décroissant, puis code du cours. */
  bestPairs: UniversityPair[];
  /** Plus ancien horodatage de collecte de ses cours, tel qu'exporté ; null sans cours. */
  oldestCollectedAt: string | null;
  /** Plus récent horodatage de collecte de ses cours, tel qu'exporté ; null sans cours. */
  latestCollectedAt: string | null;
  status: UniversityStatus;
}

/** Universités, cours lus et paires d'un pays. */
export interface CountrySummary {
  countryCode: CountryCode;
  universities: number;
  courses: number;
  matches: number;
}

export const MAX_BEST_PAIRS = 5;

/** Pays couverts, dans l'ordre d'affichage. */
export const COUNTRY_ORDER: readonly CountryCode[] = ['CN', 'JP', 'KR', 'TW'];

const LEVEL_RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };

/** Ordre caractère par caractère, indépendant de la langue, comme dans le classement. */
const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Ordre des candidats du classement (niveau, contenu couvert, code), puis sigle de Poly et identifiant du cours. */
function comparePairs(a: UniversityPair, b: UniversityPair): number {
  return (
    LEVEL_RANK[b.match.level] - LEVEL_RANK[a.match.level] ||
    b.match.contentScore - a.match.contentScore ||
    byCode(a.course.code, b.course.code) ||
    byCode(a.poly.sigle, b.poly.sigle) ||
    a.course.id - b.course.id
  );
}

/** Regroupe par clé ; un élément sans clé est écarté. */
function groupBy<T>(items: readonly T[], keyOf: (item: T) => string | undefined): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === undefined) continue;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

const count = <T>(items: readonly T[], keep: (item: T) => boolean): number =>
  items.reduce((n, item) => n + (keep(item) ? 1 : 0), 0);

/** Même règle que le classement : catalogue non public d'abord, puis catalogue non lu cette année. */
function statusOf(university: University, unread: ReadonlySet<string>): UniversityStatus {
  if (!university.catalogPublic) return 'catalogue_non_public';
  return unread.has(university.id) ? 'catalogue_non_lu' : 'ok';
}

/**
 * Horodatages extrêmes, comparés comme instants et non comme textes (« …:34Z » précède « …:34.641Z ») ;
 * un texte qui n'est pas une date est ignoré.
 */
function collectedRange(courses: readonly HostCourseOut[]): { oldest: string | null; latest: string | null } {
  let oldest: { iso: string; time: number } | null = null;
  let latest: { iso: string; time: number } | null = null;
  for (const { collectedAt } of courses) {
    const time = Date.parse(collectedAt);
    if (Number.isNaN(time)) continue;
    if (oldest === null || time < oldest.time) oldest = { iso: collectedAt, time };
    if (latest === null || time > latest.time) latest = { iso: collectedAt, time };
  }
  return { oldest: oldest?.iso ?? null, latest: latest?.iso ?? null };
}

function levelCounts(matches: readonly MatchOut[]): Record<Level, number> {
  const counts: Record<Level, number> = { elevee: 0, moyenne: 0, faible: 0 };
  for (const m of matches) counts[m.level] += 1;
  return counts;
}

/** Meilleures paires ; une paire dont le cours de Poly manque aux données est comptée mais pas montrée. */
function bestPairs(
  matches: readonly MatchOut[],
  hostById: ReadonlyMap<number, HostCourseOut>,
  polyBySigle: ReadonlyMap<string, PolyCourseOut>,
): UniversityPair[] {
  return matches
    .flatMap((match) => {
      const course = hostById.get(match.hostCourseId);
      const poly = polyBySigle.get(match.polySigle);
      return course && poly ? [{ match, course, poly }] : [];
    })
    .sort(comparePairs)
    .slice(0, MAX_BEST_PAIRS);
}

/**
 * Chiffres de chaque université, indexés par identifiant, dans l'ordre des données. Une paire compte pour
 * l'université de son cours d'accueil ; un cours ou une paire sans université connue n'est compté nulle part.
 */
export function universityStats(data: SiteData): Map<string, UniversityStats> {
  const unread = new Set(data.meta.unreadCatalogs);
  const hostById = new Map(data.hostCourses.map((c) => [c.id, c]));
  const polyBySigle = new Map(data.polyCourses.map((p) => [p.sigle, p]));
  const coursesOf = groupBy(data.hostCourses, (c) => c.universityId);
  const matchesOf = groupBy(data.matches, (m) => hostById.get(m.hostCourseId)?.universityId);

  return new Map(
    data.universities.map((university): [string, UniversityStats] => {
      const courses = coursesOf.get(university.id) ?? [];
      const matches = matchesOf.get(university.id) ?? [];
      const { oldest, latest } = collectedRange(courses);
      return [
        university.id,
        {
          courses: courses.length,
          undergrad: count(courses, (c) => c.level === 'undergrad'),
          grad: count(courses, (c) => c.level === 'grad'),
          withDescription: count(courses, (c) => c.description.trim() !== ''),
          fall: count(courses, (c) => c.terms.includes('fall')),
          spring: count(courses, (c) => c.terms.includes('spring')),
          termUnknown: count(courses, (c) => c.terms.length === 0),
          matches: levelCounts(matches),
          polySiglesMatched: [...new Set(matches.map((m) => m.polySigle))].sort(byCode),
          bestPairs: bestPairs(matches, hostById, polyBySigle),
          oldestCollectedAt: oldest,
          latestCollectedAt: latest,
          status: statusOf(university, unread),
        },
      ];
    }),
  );
}

/** Chiffres de chaque pays couvert, dans l'ordre de `COUNTRY_ORDER` ; un pays sans université compte zéro. */
export function countrySummary(data: SiteData): CountrySummary[] {
  const summaries = new Map(
    COUNTRY_ORDER.map((countryCode): [CountryCode, CountrySummary] => [
      countryCode,
      { countryCode, universities: 0, courses: 0, matches: 0 },
    ]),
  );
  const countryOf = new Map(data.universities.map((u) => [u.id, u.countryCode]));
  const hostCountry = new Map(data.hostCourses.map((c) => [c.id, countryOf.get(c.universityId)]));
  const add = (countryCode: CountryCode | undefined, key: Exclude<keyof CountrySummary, 'countryCode'>): void => {
    const summary = countryCode === undefined ? undefined : summaries.get(countryCode);
    if (summary) summary[key] += 1;
  };
  for (const u of data.universities) add(u.countryCode, 'universities');
  for (const c of data.hostCourses) add(countryOf.get(c.universityId), 'courses');
  for (const m of data.matches) add(hostCountry.get(m.hostCourseId), 'matches');
  return [...summaries.values()];
}
