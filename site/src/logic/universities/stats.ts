import { countryName } from '../countries';
import type { HostCourseOut, MatchOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import {
  UNIVERSITY_FACTS,
  type CountryCode,
  type HostTerm,
  type Level,
  type Provenance,
  type TermDates,
  type University,
  type UniversityFact,
} from '../../../../shared/types';
import { formatDay } from '../format';
import type { RankedUniversity } from '../rank';

/** État du catalogue d'une université, tel que le classement le donne. */
export type UniversityStatus = RankedUniversity['status'];

/** Une paire de l'université : son cours d'accueil, le cours de Poly comparé et leur comparaison. */
export interface UniversityPair {
  match: MatchOut;
  course: HostCourseOut;
  poly: PolyCourseOut;
}

/** Un cours de Poly qui a au moins une paire dans l'université : nombre de ses paires et la plus forte. */
export interface PolyCourseCoverage {
  poly: PolyCourseOut;
  /** Paires de ce cours de Poly avec les cours de l'université. */
  pairs: number;
  /** Sa paire la plus forte, dans l'ordre de `bestPairs`. */
  best: UniversityPair;
}

/** Chiffres d'une université partenaire, tirés de ses cours lus et de leurs paires. */
export interface UniversityStats {
  /** Cours d'accueil lus. */
  courses: number;
  /** Cours dont la source dit qu'ils sont donnés en anglais ; les autres sont de langue non précisée. */
  english: number;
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
  /** Cours de Poly présents dans les données qui ont au moins une paire ici, triés par sigle. */
  coverage: PolyCourseCoverage[];
  /** Plus ancien horodatage de collecte de ses cours, tel qu'exporté ; null sans cours ni date lisible. */
  oldestCollectedAt: string | null;
  /** Plus récent horodatage de collecte de ses cours, tel qu'exporté ; null sans cours ni date lisible. */
  latestCollectedAt: string | null;
  /** Même règle que le classement. */
  status: UniversityStatus;
}

/** Universités, cours lus et paires d'un pays. */
export interface CountrySummary {
  countryCode: CountryCode;
  universities: number;
  courses: number;
  matches: number;
}

/** Nombre de meilleures paires gardées par université. */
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

/**
 * Paires montrables, de la plus forte à la plus faible ; une paire dont le cours d'accueil ou le cours de Poly manque
 * aux données est comptée mais pas montrée.
 */
function rankedPairs(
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
    .sort(comparePairs);
}

/** Paires regroupées par cours de Poly, triées par sigle ; la plus forte est la première de son groupe. */
function coverageOf(ranked: readonly UniversityPair[]): PolyCourseCoverage[] {
  return [...groupBy(ranked, (p) => p.poly.sigle).values()]
    .map((pairs) => ({ poly: pairs[0]!.poly, pairs: pairs.length, best: pairs[0]! }))
    .sort((a, b) => byCode(a.poly.sigle, b.poly.sigle));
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
      const ranked = rankedPairs(matches, hostById, polyBySigle);
      const { oldest, latest } = collectedRange(courses);
      return [
        university.id,
        {
          courses: courses.length,
          english: count(courses, (c) => c.language === 'en'),
          undergrad: count(courses, (c) => c.level === 'undergrad'),
          grad: count(courses, (c) => c.level === 'grad'),
          withDescription: count(courses, (c) => c.description.trim() !== ''),
          fall: count(courses, (c) => c.terms.includes('fall')),
          spring: count(courses, (c) => c.terms.includes('spring')),
          termUnknown: count(courses, (c) => c.terms.length === 0),
          matches: levelCounts(matches),
          polySiglesMatched: [...new Set(matches.map((m) => m.polySigle))].sort(byCode),
          bestPairs: ranked.slice(0, MAX_BEST_PAIRS),
          coverage: coverageOf(ranked),
          oldestCollectedAt: oldest,
          latestCollectedAt: latest,
          status: statusOf(university, unread),
        },
      ];
    }),
  );
}

/**
 * Chiffres de chaque pays : ceux de `COUNTRY_ORDER` d'abord (zéro sans université), puis les autres pays des
 * données dans l'ordre de leur nom.
 */
export function countrySummary(data: SiteData): CountrySummary[] {
  const summaries = new Map(
    COUNTRY_ORDER.map((countryCode): [CountryCode, CountrySummary] => [
      countryCode,
      { countryCode, universities: 0, courses: 0, matches: 0 },
    ]),
  );
  const others = [...new Set(data.universities.map((u) => u.countryCode))]
    .filter((code) => !summaries.has(code))
    .sort((a, b) => countryName(a).localeCompare(countryName(b), 'fr'));
  for (const countryCode of others) summaries.set(countryCode, { countryCode, universities: 0, courses: 0, matches: 0 });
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

/** Faits affichés en texte sur la fiche d'une université ; les coordonnées servent à la carte. */
export type DisplayedFact = Exclude<UniversityFact, 'coordinates'>;

/** Affichage d'un fait : son libellé et sa valeur mise en forme, null quand le fait n'est pas publié. */
export interface UniversityFactRow {
  fact: DisplayedFact;
  label: string;
  format: (u: University) => string | null;
}

/** Fait publié prêt à afficher, avec sa source quand elle a été relevée. */
export interface FactRow {
  fact: DisplayedFact;
  label: string;
  value: string;
  provenance: Provenance | undefined;
}

const CREDIT_SYSTEM_LABEL: Record<NonNullable<University['creditSystem']>, string> = { ECTS: 'ECTS', local: 'crédits locaux' };

/** Texte publié sans espaces autour ; null s'il est vide. */
function text(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

/** Date d'un trimestre d'accueil au format du site ; null si elle n'est pas publiée (absente ou blanche). */
const termDay =
  (term: HostTerm, key: keyof TermDates) =>
  (u: University): string | null => {
    const iso = text(u.terms[term]?.[key] ?? null);
    return iso === null ? null : formatDay(iso);
  };

const FACT_DISPLAY: Record<DisplayedFact, Omit<UniversityFactRow, 'fact'>> = {
  name: { label: 'Nom', format: (u) => text(u.name) },
  city: { label: 'Ville', format: (u) => text(u.city) },
  website: { label: 'Site web', format: (u) => text(u.website) },
  catalogUrl: { label: 'Catalogue des cours', format: (u) => text(u.catalogUrl) },
  creditSystem: { label: 'Système de crédits', format: (u) => (u.creditSystem === null ? null : CREDIT_SYSTEM_LABEL[u.creditSystem]) },
  contactHoursPerCredit: {
    label: 'Valeur d’un crédit',
    // Valeur publiée telle quelle (11,25 h), sans arrondi au dixième.
    format: (u) =>
      u.contactHoursPerCredit === null ? null : `${String(u.contactHoursPerCredit).replace('.', ',')} h de contact par crédit`,
  },
  'terms.fall.start': { label: 'Début du trimestre d’automne', format: termDay('fall', 'start') },
  'terms.fall.end': { label: 'Fin du trimestre d’automne', format: termDay('fall', 'end') },
  'terms.fall.examsEnd': { label: 'Fin des examens d’automne', format: termDay('fall', 'examsEnd') },
  'terms.spring.start': { label: 'Début du trimestre de printemps', format: termDay('spring', 'start') },
  'terms.spring.end': { label: 'Fin du trimestre de printemps', format: termDay('spring', 'end') },
  'terms.spring.examsEnd': { label: 'Fin des examens de printemps', format: termDay('spring', 'examsEnd') },
  restrictions: { label: 'Restrictions pour les étudiants d’échange', format: (u) => text(u.restrictions) },
  exchangeContact: { label: 'Contact des échanges', format: (u) => text(u.exchangeContact) },
  catalogPublic: {
    label: 'Catalogue public',
    // Sans source, `true` veut dire « pas encore vérifié » : rien n'est affiché.
    format: (u) => (u.provenance.catalogPublic === undefined && u.catalogPublic ? null : u.catalogPublic ? 'oui' : 'non'),
  },
  // Faits de l'entente : texte publié par le tableau de bord MoveOn de Poly, tel quel.
  'exchange.places': { label: 'Places disponibles', format: (u) => text(u.exchange?.places ?? null) },
  'exchange.applications': { label: 'Candidatures reçues', format: (u) => text(u.exchange?.applications ?? null) },
  'exchange.gpa': { label: 'Moyenne requise', format: (u) => text(u.exchange?.gpa ?? null) },
  'exchange.languages': { label: 'Langue d’enseignement', format: (u) => text(u.exchange?.languages ?? null) },
  'exchange.programs': {
    label: 'Programmes de génie offerts (à titre indicatif)',
    format: (u) => {
      const list = programList(u);
      return list.length === 0 ? null : list.join(', ');
    },
  },
  // Faits de la fiche détaillée MoveOn de l'entente, tels que publiés (« Contact » n'est pas repris).
  'exchange.languageRequirements': { label: 'Exigences linguistiques', format: (u) => text(u.exchange?.languageRequirements ?? null) },
  'exchange.housing': { label: 'Résidences disponibles', format: (u) => text(u.exchange?.housing ?? null) },
  'exchange.fallTerm': { label: 'Session d’automne (dates approximatives)', format: (u) => text(u.exchange?.fallTerm ?? null) },
  'exchange.winterTerm': { label: 'Session d’hiver (dates approximatives)', format: (u) => text(u.exchange?.winterTerm ?? null) },
  'exchange.comments': { label: 'Commentaires de l’entente', format: (u) => text(u.exchange?.comments ?? null) },
};

/** Programmes de génie publiés pour l'entente (MoveOn les sépare par « || ») ; liste vide si non publiés. */
export function programList(u: University): string[] {
  return (u.exchange?.programs ?? '')
    .split('||')
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

/** Faits affichés sur la fiche d'une université, dans l'ordre de `UNIVERSITY_FACTS`, coordonnées exclues. */
export const UNIVERSITY_FACT_ROWS: readonly UniversityFactRow[] = UNIVERSITY_FACTS.filter(
  (fact): fact is DisplayedFact => fact !== 'coordinates',
).map((fact) => ({ fact, ...FACT_DISPLAY[fact] }));

/** Faits publiés de l'université, dans l'ordre d'affichage, chacun avec sa source ; un fait non publié est omis. */
export function factRows(university: University): FactRow[] {
  return UNIVERSITY_FACT_ROWS.flatMap(({ fact, label, format }): FactRow[] => {
    const value = format(university);
    return value === null ? [] : [{ fact, label, value, provenance: university.provenance[fact] }];
  });
}

/** Étendue d'un trimestre d'accueil sur un calendrier, en dates ISO. */
export interface TermSpan {
  start: string | null;
  end: string | null;
}

/** Du début à la fin des examens, ou à défaut à la fin du trimestre ; null pour une borne non publiée (absente ou blanche). */
export function termSpan(dates: TermDates | null): TermSpan {
  return { start: text(dates?.start ?? null), end: text(dates?.examsEnd ?? null) ?? text(dates?.end ?? null) };
}
