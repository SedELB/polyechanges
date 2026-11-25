import type { HostCourseOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, Level, PolyTerm, University } from '../../../../shared/types';
import { countryName } from '../countries';
import { TERM_MAP, type Candidate, type RankedUniversity } from '../rank';

/** Trimestre de départ à Poly, ou `tous` : aucun filtre de trimestre. */
export type TermFilter = PolyTerm | 'tous';

/** Cycle d'études des cours d'accueil, ou `tous`. */
export type CycleFilter = 'tous' | HostCourseOut['level'];

/** État du catalogue d'une université, comme dans le classement. */
export type CatalogStatus = RankedUniversity['status'];

/** Ordre des pays dans les vues de coordination. */
export const COUNTRY_ORDER: readonly CountryCode[] = ['CN', 'JP', 'KR', 'TW'];

/** Rang des niveaux : élevée, puis moyenne, puis faible (comme le classement). */
export const LEVEL_RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };

/** Comparaison simple des codes et des sigles, comme le classement. */
export const compareCodes = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Rang d'un pays dans `COUNTRY_ORDER` ; un pays absent de la liste passe en dernier. */
export function countryRank(code: CountryCode): number {
  const rank = COUNTRY_ORDER.indexOf(code);
  return rank === -1 ? COUNTRY_ORDER.length : rank;
}

/**
 * Pays : CN, JP, KR, TW, puis les autres par nom français et par code. Chaque pays est ainsi contigu (une seule
 * colonne de groupe dans la matrice de couverture).
 */
export function compareCountries(a: CountryCode, b: CountryCode): number {
  return (
    countryRank(a) - countryRank(b) ||
    countryName(a).localeCompare(countryName(b), 'fr') ||
    (a < b ? -1 : a > b ? 1 : 0)
  );
}

/** Universités : pays (voir `compareCountries`), puis nom en ordre français. */
export function compareUniversities(a: University, b: University): number {
  return compareCountries(a.countryCode, b.countryCode) || a.name.localeCompare(b.name, 'fr');
}

/** Candidats : niveau décroissant, contenu couvert décroissant, puis code du cours d'accueil (ordre du classement). */
export function compareCandidates(a: Candidate, b: Candidate): number {
  return (
    LEVEL_RANK[b.match.level] - LEVEL_RANK[a.match.level] ||
    b.match.contentScore - a.match.contentScore ||
    compareCodes(a.course.code, b.course.code) ||
    a.course.id - b.course.id
  );
}

/** Catalogue non public, public mais non lu cette année, ou lu (`ok`), comme dans le classement. */
export function catalogStatus(university: University, unreadCatalogs: readonly string[]): CatalogStatus {
  if (!university.catalogPublic) return 'catalogue_non_public';
  return unreadCatalogs.includes(university.id) ? 'catalogue_non_lu' : 'ok';
}

/** Cours de Poly comparés qui ont une grille de notions, triés par sigle. */
export function comparableCourses(data: SiteData): PolyCourseOut[] {
  return data.polyCourses
    .filter((c) => c.compared && (data.notions[c.sigle] ?? []).length > 0)
    .sort((a, b) => compareCodes(a.sigle, b.sigle));
}

/** Cours offert au trimestre d'accueil correspondant, ou dont le trimestre n'est pas publié ; `tous` garde tout. */
export function keepsTerm(course: HostCourseOut, term: TermFilter): boolean {
  return term === 'tous' || course.terms.length === 0 || course.terms.includes(TERM_MAP[term]);
}

/** Cours du cycle demandé ; `tous` garde tout. */
export function keepsCycle(course: HostCourseOut, cycle: CycleFilter): boolean {
  return cycle === 'tous' || course.level === cycle;
}

/** Correspondance retenue, avec son cours de Poly et l'université du cours d'accueil. */
export interface SelectedMatch {
  candidate: Candidate;
  poly: PolyCourseOut;
  university: University;
}

/**
 * Correspondances des cours de Poly comparables dont le cours d'accueil passe les filtres, dans l'ordre des données.
 * Rien n'est attribué : un cours d'accueil reste candidat pour chaque cours de Poly auquel il correspond, contrairement
 * au classement. Un cours sans trimestre publié est gardé et signalé (`termUnknown`), comme dans le classement. Une
 * correspondance dont un cours ou l'université manque aux données est ignorée.
 */
export function selectMatches(data: SiteData, filters: { term: TermFilter; cycle: CycleFilter }): SelectedMatch[] {
  const polyBySigle = new Map(comparableCourses(data).map((c) => [c.sigle, c]));
  const hostById = new Map(data.hostCourses.map((c) => [c.id, c]));
  const universityById = new Map(data.universities.map((u) => [u.id, u]));

  const selected: SelectedMatch[] = [];
  for (const match of data.matches) {
    const poly = polyBySigle.get(match.polySigle);
    const course = hostById.get(match.hostCourseId);
    const university = course && universityById.get(course.universityId);
    if (!poly || !course || !university) continue;
    if (!keepsTerm(course, filters.term) || !keepsCycle(course, filters.cycle)) continue;
    selected.push({ candidate: { match, course, termUnknown: course.terms.length === 0 }, poly, university });
  }
  return selected;
}
