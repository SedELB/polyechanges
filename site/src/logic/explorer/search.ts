import type { HostCourseOut, MatchOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { CountryCode, HostTerm, Level, University } from '../../../../shared/types';

/** Cycle d'études d'un cours d'accueil. */
export type Cycle = HostCourseOut['level'];

/** Une recherche. Champ absent, liste vide ou « tous » : pas de filtre. */
export interface ExplorerQuery {
  /** Mots qui doivent tous se trouver (ET) dans le code, le titre, la description ou le nom de l'université du cours. */
  text?: string;
  countryCodes?: readonly CountryCode[];
  universityIds?: readonly string[];
  cycle?: 'tous' | Cycle;
  /**
   * Trimestre de l'université d'accueil (`TERM_MAP` donne celui d'un trimestre de Poly). Un cours dont le trimestre
   * n'est pas publié (`terms` vide) est gardé, sans être signalé.
   */
  term?: 'tous' | HostTerm;
  /** Seulement les cours qui ont une description. */
  withDescription?: boolean;
  /** Seulement les cours qui ont au moins une correspondance avec un cours de Poly. */
  withMatches?: boolean;
}

export interface SearchOptions {
  /** Nombre maximal de résultats rendus ; tous par défaut. */
  limit?: number;
  /** Nombre de résultats sautés ; 0 par défaut. */
  offset?: number;
}

export interface SearchHit {
  course: HostCourseOut;
  university: University;
  /** Correspondances du cours : niveau décroissant, puis score de contenu décroissant, puis sigle. Tableau neuf, l'index n'en dépend pas. */
  matches: MatchOut[];
  /** Points du texte cherché ; 0 sans texte. */
  score: number;
}

export interface SearchResult {
  /** Cours trouvés, avant pagination. */
  total: number;
  results: SearchHit[];
}

/** Cours trouvés par valeur de filtre ; chaque facette ignore son propre filtre, pas les autres. */
export interface Facets {
  /** Les quatre pays, zéro compris. */
  countryCode: Record<CountryCode, number>;
  /** Chaque université de l'index, zéro compris, dans l'ordre des noms. */
  universityId: Record<string, number>;
  cycle: Record<Cycle, number>;
}

/** Cours d'accueil prêt pour la recherche. */
export interface IndexedCourse {
  course: HostCourseOut;
  university: University;
  /** Niveau décroissant, puis score de contenu décroissant, puis sigle. */
  matches: readonly MatchOut[];
  /** Champs passés par `normalizeText`. */
  normalized: { code: string; title: string; description: string; universityName: string };
}

/** Index de recherche, construit une fois par `buildIndex`. */
export interface ExplorerIndex {
  /** Ordre sans texte cherché : nom de l'université, puis code. */
  courses: readonly IndexedCourse[];
  /** Toutes les universités, même sans cours, dans l'ordre des noms. */
  universities: readonly University[];
  courseById: ReadonlyMap<number, IndexedCourse>;
  universityById: ReadonlyMap<string, University>;
  polyCourseBySigle: ReadonlyMap<string, PolyCourseOut>;
}

/** Points d'un mot, au meilleur endroit du cours où il se trouve. */
const POINTS = {
  codeEqual: 120,
  codeStart: 80,
  /** Ailleurs dans le code, cas que le barème ne prévoit pas : numéro tapé sans son préfixe (« 10001 » pour CS.10001). */
  codeInside: 40,
  titleWordStart: 30,
  titleInside: 20,
  university: 10,
  description: 5,
} as const;

const LEVEL_RANK: Record<Level, number> = { elevee: 2, moyenne: 1, faible: 0 };
const NO_COUNTRY: Record<CountryCode, number> = { CN: 0, JP: 0, KR: 0, TW: 0 };
/** Même ordre que `localeCompare(…, 'fr')`, préparé une fois. */
const collator = new Intl.Collator('fr');
const MARKS = /\p{M}/gu;
const FINAL_SIGMA = /ς/gu;
const SPACES = /\s+/gu;
/** Espaces, ponctuation de liste et guillemets : jamais dans un code de cours. */
const SEPARATORS = /[\s,;:!?"«»“”„]+/u;
const ENDS_WITH_WORD_CHAR = /[\p{L}\p{N}]$/u;

/**
 * Décomposition (NFD), marques combinantes retirées, minuscules ; ς final pris pour σ, pour que la minuscule de Σ ne
 * dépende pas de ses voisines : le surlignage plie lettre par lettre et doit trouver le même texte.
 */
function fold(s: string): string {
  return s.normalize('NFD').replace(MARKS, '').toLowerCase().replace(FINAL_SIGMA, 'σ');
}

/**
 * Texte comparable sans accents ni casse : décomposition (NFD), marques combinantes retirées, minuscules (ς final pris
 * pour σ), espaces consécutifs réduits à un seul et retirés aux bouts.
 */
export function normalizeText(s: string): string {
  return fold(s).replace(SPACES, ' ').trim();
}

/** Mots d'une recherche : texte normalisé coupé aux espaces, à la ponctuation de liste et aux guillemets ; sans doublons. */
export function tokenize(text: string): string[] {
  return [...new Set(normalizeText(text).split(SEPARATORS).filter((token) => token !== ''))];
}

/**
 * Texte plié caractère par caractère comme `normalizeText`, avec la plage d'origine [début, fin[ de chaque unité. Les
 * espaces restent tels quels : un mot cherché n'en contient pas. Une marque combinante allonge la plage de sa lettre.
 */
function foldWithOffsets(text: string): { folded: string; starts: number[]; ends: number[] } {
  let folded = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let start = 0;
  for (const ch of text) {
    const end = start + ch.length;
    const f = ch < '\u0080' ? ch.toLowerCase() : fold(ch);
    if (f === '') {
      // Marque combinante : elle rejoint toutes les unités de la lettre qui la porte.
      const letter = starts.length - 1;
      for (let k = letter; k >= 0 && starts[k] === starts[letter]; k--) ends[k] = end;
    }
    for (let k = 0; k < f.length; k++) {
      starts.push(start);
      ends.push(end);
    }
    folded += f;
    start = end;
  }
  return { folded, starts, ends };
}

/** Plages triées, fusionnées quand elles se chevauchent ou se touchent. */
function mergeRanges(ranges: [number, number][]): [number, number][] {
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

/**
 * Plages [début, fin[ du texte d'origine (comme `slice`) où se trouvent les mots, sans tenir compte des accents ni de
 * la casse : triées, fusionnées quand elles se chevauchent ou se touchent. Les mots sont coupés comme une recherche.
 */
export function highlightRanges(text: string, tokens: readonly string[]): [number, number][] {
  const needles = [...new Set(tokens.flatMap((token) => tokenize(token)))];
  if (needles.length === 0 || text === '') return [];
  const { folded, starts, ends } = foldWithOffsets(text);
  const ranges: [number, number][] = [];
  for (const needle of needles) {
    for (let at = folded.indexOf(needle); at !== -1; at = folded.indexOf(needle, at + 1)) {
      ranges.push([starts[at], ends[at + needle.length - 1]]);
    }
  }
  return mergeRanges(ranges);
}

/** Niveau décroissant, puis score de contenu décroissant, puis sigle. */
function compareMatches(a: MatchOut, b: MatchOut): number {
  return LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || b.contentScore - a.contentScore || collator.compare(a.polySigle, b.polySigle);
}

/** Nom de l'université, puis code, puis identifiant. */
function compareByUniversity(a: IndexedCourse, b: IndexedCourse): number {
  return collator.compare(a.university.name, b.university.name) || collator.compare(a.course.code, b.course.code) || a.course.id - b.course.id;
}

/** Prépare la recherche, une fois pour toutes, sans modifier les données. Un cours dont l'université est inconnue est écarté. */
export function buildIndex(data: SiteData): ExplorerIndex {
  const universities = [...data.universities].sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.id, b.id));
  const universityById = new Map(universities.map((u) => [u.id, u]));
  const universityNames = new Map(universities.map((u) => [u.id, normalizeText(u.name)]));
  const matchesByCourse = new Map<number, MatchOut[]>();
  for (const match of data.matches) {
    const list = matchesByCourse.get(match.hostCourseId);
    if (list) list.push(match);
    else matchesByCourse.set(match.hostCourseId, [match]);
  }

  const courses: IndexedCourse[] = [];
  for (const course of data.hostCourses) {
    const university = universityById.get(course.universityId);
    if (!university) continue;
    courses.push({
      course,
      university,
      matches: (matchesByCourse.get(course.id) ?? []).sort(compareMatches),
      normalized: {
        code: normalizeText(course.code),
        title: normalizeText(course.title),
        description: normalizeText(course.description),
        universityName: universityNames.get(university.id) ?? '',
      },
    });
  }
  courses.sort(compareByUniversity);

  return {
    courses,
    universities,
    courseById: new Map(courses.map((c) => [c.course.id, c])),
    universityById,
    polyCourseBySigle: new Map(data.polyCourses.map((p) => [p.sigle, p])),
  };
}

type Keep = (entry: IndexedCourse) => boolean;

/** Filtres d'une recherche, séparés pour que chaque facette ignore le sien ; `rest` réunit ceux qui n'en sont pas. */
function filtersOf(query: ExplorerQuery): { country: Keep; university: Keep; cycle: Keep; rest: Keep } {
  const countries = query.countryCodes?.length ? new Set(query.countryCodes) : null;
  const universities = query.universityIds?.length ? new Set(query.universityIds) : null;
  const cycle = query.cycle === 'tous' ? undefined : query.cycle;
  const term = query.term === 'tous' ? undefined : query.term;
  return {
    country: (e) => countries === null || countries.has(e.university.countryCode),
    university: (e) => universities === null || universities.has(e.university.id),
    cycle: (e) => cycle === undefined || e.course.level === cycle,
    rest: (e) =>
      (term === undefined || e.course.terms.length === 0 || e.course.terms.includes(term)) &&
      (!query.withDescription || e.normalized.description !== '') &&
      (!query.withMatches || e.matches.length > 0),
  };
}

/** Vrai si le mot commence un mot du texte : en tête, ou après un caractère qui n'est ni lettre ni chiffre. */
function startsWord(text: string, token: string): boolean {
  for (let at = text.indexOf(token); at !== -1; at = text.indexOf(token, at + 1)) {
    // Deux unités avant : un caractère hors du plan de base en prend deux.
    if (!ENDS_WITH_WORD_CHAR.test(text.slice(Math.max(0, at - 2), at))) return true;
  }
  return false;
}

/** Points d'un mot au meilleur endroit du cours où il se trouve ; null s'il ne s'y trouve pas. */
function tokenPoints(fields: IndexedCourse['normalized'], token: string): number | null {
  if (fields.code === token) return POINTS.codeEqual;
  if (fields.code.startsWith(token)) return POINTS.codeStart;
  if (fields.code.includes(token)) return POINTS.codeInside;
  if (startsWord(fields.title, token)) return POINTS.titleWordStart;
  if (fields.title.includes(token)) return POINTS.titleInside;
  if (fields.universityName.includes(token)) return POINTS.university;
  if (fields.description.includes(token)) return POINTS.description;
  return null;
}

/** Somme des points des mots ; null si un mot manque (tous doivent se trouver). */
function textScore(entry: IndexedCourse, tokens: readonly string[]): number | null {
  let score = 0;
  for (const token of tokens) {
    const points = tokenPoints(entry.normalized, token);
    if (points === null) return null;
    score += points;
  }
  return score;
}

interface Found {
  entry: IndexedCourse;
  score: number;
}

/** Score décroissant, puis code, puis nom de l'université, puis identifiant. */
function compareFound(a: Found, b: Found): number {
  return b.score - a.score || collator.compare(a.entry.course.code, b.entry.course.code) || compareByUniversity(a.entry, b.entry);
}

/** Tranche [début, fin[ des résultats : bornes arrondies vers le bas, jamais négatives ; absentes ou non finies, 0 et sans limite. */
function pageBounds({ limit, offset }: SearchOptions): [number, number] {
  const start = offset !== undefined && Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const count = limit !== undefined && Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : Infinity;
  return [start, start + count];
}

/**
 * Cours qui passent les filtres et contiennent tous les mots du texte (ET). Chaque mot vaut ses points au meilleur
 * endroit où il se trouve : code identique 120, début du code 80, ailleurs dans le code 40, début d'un mot du titre 30,
 * ailleurs dans le titre 20, nom de l'université 10, description 5 ; le score d'un cours est la somme sur ses mots.
 * Tri par score décroissant, puis code (`localeCompare`), puis nom de l'université. Sans texte : tous les cours filtrés,
 * par nom de l'université puis code, score 0.
 */
export function searchCourses(index: ExplorerIndex, query: ExplorerQuery, options: SearchOptions = {}): SearchResult {
  const tokens = tokenize(query.text ?? '');
  const filters = filtersOf(query);
  const found: Found[] = [];
  for (const entry of index.courses) {
    if (!filters.country(entry) || !filters.university(entry) || !filters.cycle(entry) || !filters.rest(entry)) continue;
    const score = textScore(entry, tokens);
    if (score !== null) found.push({ entry, score });
  }
  if (tokens.length > 0) found.sort(compareFound);
  const [start, end] = pageBounds(options);
  const results = found
    .slice(start, end)
    .map(({ entry, score }): SearchHit => ({ course: entry.course, university: entry.university, matches: [...entry.matches], score }));
  return { total: found.length, results };
}

/**
 * Cours trouvés par pays, par université et par cycle, pour le texte et les autres filtres : chaque facette ignore son
 * propre filtre (les comptes d'universités suivent le pays et le cycle choisis, pas l'université choisie).
 */
export function facets(index: ExplorerIndex, query: ExplorerQuery): Facets {
  const tokens = tokenize(query.text ?? '');
  const filters = filtersOf(query);
  const counts: Facets = {
    // Chaque pays de l'annuaire a son compte, même sans cours lu (sinon « NaN » dans les filtres).
    countryCode: { ...NO_COUNTRY, ...Object.fromEntries(index.universities.map((u) => [u.countryCode, 0])) },
    universityId: Object.fromEntries(index.universities.map((u) => [u.id, 0])),
    cycle: { undergrad: 0, grad: 0 },
  };
  for (const entry of index.courses) {
    const country = filters.country(entry);
    const university = filters.university(entry);
    const cycle = filters.cycle(entry);
    // Un cours écarté par deux de ces filtres ne compte dans aucune facette.
    if (Number(country) + Number(university) + Number(cycle) < 2) continue;
    if (!filters.rest(entry) || textScore(entry, tokens) === null) continue;
    if (university && cycle) counts.countryCode[entry.university.countryCode] = (counts.countryCode[entry.university.countryCode] ?? 0) + 1;
    if (country && cycle) counts.universityId[entry.university.id] += 1;
    if (country && university) counts.cycle[entry.course.level] += 1;
  }
  return counts;
}
