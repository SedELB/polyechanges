import type { HostCourseOut, MatchOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, Level, University } from '../../../../shared/types';

/*
 * Ce que l'accueil tire des données du site, calculé à l'affichage : chiffres clés, exemple de correspondance et
 * destinations. Rien n'y est recopié à la main.
 */

/** Nom des pays ou territoires des universités partenaires. */
export const COUNTRY_LABEL: Record<CountryCode, string> = { CN: 'Chine', JP: 'Japon', KR: 'Corée du Sud', TW: 'Taïwan' };

const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];
const LEVEL_RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };

/** Ordre caractère par caractère, indépendant de la langue, comme dans le classement de l'outil. */
const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Chiffres clés de l'accueil. */
export interface HomeFigures {
  /** Universités partenaires. */
  universities: number;
  /** Universités dont au moins un cours a été lu (catalogue public, lu cette année). */
  catalogsRead: number;
  /** Pays ou territoires des universités partenaires, triés par nom. */
  countries: CountryCode[];
  /** Cours d'accueil lus dans les catalogues, toutes langues. */
  coursesRead: number;
  /** Cours d'accueil en anglais. */
  englishCourses: number;
  /** Cours de Poly comparés : marqués comparés et pourvus d'une grille de notions. */
  polyCompared: number;
  /** Correspondances proposées : paires avec un niveau, dont les deux cours sont dans les données. */
  pairs: number;
  /** Correspondances proposées, par niveau. */
  pairsByLevel: Record<Level, number>;
}

/** Une correspondance, avec ses deux cours et l'université d'accueil. */
export interface HomePair {
  match: MatchOut;
  poly: PolyCourseOut;
  course: HostCourseOut;
  university: University;
}

/** Universités partenaires d'un pays ou territoire. */
export interface Destination {
  countryCode: CountryCode;
  /** Triées par nom. */
  universities: University[];
}

/** Pays ou territoires triés par nom, en français. */
function sortCountries(codes: Iterable<CountryCode>): CountryCode[] {
  return [...new Set(codes)].sort((a, b) => (COUNTRY_LABEL[a] ?? a).localeCompare(COUNTRY_LABEL[b] ?? b, 'fr'));
}

/** Correspondances dont le cours de Poly, le cours d'accueil et l'université sont dans les données. */
function resolvedPairs(data: SiteData): HomePair[] {
  const hostById = new Map(data.hostCourses.map((c) => [c.id, c]));
  const polyBySigle = new Map(data.polyCourses.map((c) => [c.sigle, c]));
  const universityById = new Map(data.universities.map((u) => [u.id, u]));
  return data.matches.flatMap((match) => {
    const course = hostById.get(match.hostCourseId);
    const poly = polyBySigle.get(match.polySigle);
    const university = course ? universityById.get(course.universityId) : undefined;
    return course && poly && university ? [{ match, poly, course, university }] : [];
  });
}

/** Chiffres clés, calculés sur les données chargées. */
export function homeFigures(data: SiteData): HomeFigures {
  const unread = new Set(data.meta.unreadCatalogs);
  const withCourses = new Set(data.hostCourses.map((c) => c.universityId));
  const pairs = resolvedPairs(data);
  const pairsByLevel: Record<Level, number> = { elevee: 0, moyenne: 0, faible: 0 };
  for (const { match } of pairs) if (match.level in pairsByLevel) pairsByLevel[match.level] += 1;
  return {
    universities: data.universities.length,
    catalogsRead: data.universities.filter((u) => u.catalogPublic && !unread.has(u.id) && withCourses.has(u.id)).length,
    countries: sortCountries(data.universities.map((u) => u.countryCode)),
    coursesRead: data.hostCourses.length,
    englishCourses: data.hostCourses.filter((c) => c.language === 'en').length,
    polyCompared: data.polyCourses.filter((c) => c.compared && (data.notions[c.sigle]?.length ?? 0) > 0).length,
    pairs: pairs.length,
    pairsByLevel,
  };
}

/** Ordre de force : niveau, part des notions trouvées, nombre de notions trouvées, puis sigle, code et identifiant. */
function compareStrength(a: HomePair, b: HomePair): number {
  return (
    (LEVEL_RANK[b.match.level] ?? -1) - (LEVEL_RANK[a.match.level] ?? -1) ||
    b.match.contentScore - a.match.contentScore ||
    b.match.notionsFound.length - a.match.notionsFound.length ||
    byCode(a.poly.sigle, b.poly.sigle) ||
    byCode(a.course.code, b.course.code) ||
    a.course.id - b.course.id
  );
}

/**
 * Correspondance la plus forte des données : de niveau élevée s'il y en a une, avec la plus grande part des notions
 * de la grille trouvées ; sinon la meilleure disponible. Nulle sans aucune correspondance.
 */
export function strongestPair(data: SiteData): HomePair | null {
  let best: HomePair | null = null;
  for (const pair of resolvedPairs(data)) if (best === null || compareStrength(pair, best) < 0) best = pair;
  return best;
}

/** Notions de la grille du cours de Poly : trouvées dans le cours d'accueil, et en tout. */
export function notionCounts(match: MatchOut): { found: number; total: number } {
  const found = match.notionsFound.length;
  return { found, total: found + match.notionsMissing.length };
}

/** Universités partenaires par pays ou territoire, pays triés par nom puis universités par nom. */
export function destinations(data: SiteData): Destination[] {
  return sortCountries(data.universities.map((u) => u.countryCode)).map((countryCode) => ({
    countryCode,
    universities: data.universities
      .filter((u) => u.countryCode === countryCode)
      .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  }));
}

/** Niveaux, de élevée à faible. */
export const LEVEL_ORDER = LEVELS;

const integer = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

/** Nombre entier avec l'espace des milliers : « 1 112 ». */
export const formatCount = (n: number): string => integer.format(n);

/** « 1 université », « 4 universités ». */
export const universitiesLabel = (n: number): string => `${formatCount(n)} ${n > 1 ? 'universités' : 'université'}`;

/** Liste en français : « A », « A et B », « A, B et C ». */
export function joinFr(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}
