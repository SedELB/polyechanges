import type { HostCourseOut, MatchOut, PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { Level, PolyCourse, Provenance, University, UniversityFact, Workload } from '../../../../shared/types';
import { explainWorkload, hostContactHours, type WorkloadExplanation } from '../../../../shared/workload';
import { LEVEL_RULES, type LevelRuleRow } from '../../content/methode/criterion';

/*
 * Chiffres de la page « Méthode et fiabilité » calculés sur les données du site : rien n'y est recopié à la main.
 */

/** Niveaux, du plus fort au plus faible. */
export const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];

const RANK: Record<Level, number> = { faible: 0, moyenne: 1, elevee: 2 };

export type LevelTally = Record<Level, number>;

const emptyTally = (): LevelTally => ({ elevee: 0, moyenne: 0, faible: 0 });

/** Correspondances par niveau. */
export function tallyLevels(matches: readonly MatchOut[]): LevelTally {
  const tally = emptyTally();
  for (const m of matches) tally[m.level]++;
  return tally;
}

/** Cours de Poly comparés : ceux qui ont une grille de notions. */
export function gridCourses(data: SiteData): PolyCourseOut[] {
  return data.polyCourses.filter((c) => c.compared && (data.notions[c.sigle]?.length ?? 0) > 0);
}

export interface Overview {
  universities: number;
  hostCourses: number;
  /** Cours d'accueil annoncés en anglais, puis de langue non publiée. */
  english: number;
  unknownLanguage: number;
  /** Faits sur les universités qui citent leur source (lien, date, extrait). */
  sourcedFacts: number;
  /** Universités dont les crédits sont des ECTS. */
  ectsUniversities: number;
  /** Universités dont le système de crédits est publié (ECTS ou crédits locaux). */
  creditSystemKnown: number;
  /** Universités dont au moins un cours d'accueil est publié. */
  catalogsRead: number;
  polyCourses: number;
  /** Cours de Poly dotés d'une grille, et leurs notions. */
  gridCourses: number;
  notions: number;
  minNotions: number;
  maxNotions: number;
  /** Paires calculées : chaque cours doté d'une grille avec chaque cours d'accueil publié. */
  comparedPairs: number;
  /** Paires qui ont un niveau : les seules que le site propose. */
  matches: number;
  levels: LevelTally;
  workloads: Record<Workload, number>;
  /** Correspondances calculées sur le titre seul (description non publiée). */
  titleOnly: number;
  universitiesWithMatches: number;
  polyWithMatches: number;
}

export function overview(data: SiteData): Overview {
  const grids = gridCourses(data).map((c) => data.notions[c.sigle]?.length ?? 0);
  const universityOfHost = new Map(data.hostCourses.map((h) => [h.id, h.universityId]));
  const workloads: Record<Workload, number> = { conforme: 0, trop_legere: 0, trop_lourde: 0, inconnue: 0 };
  for (const m of data.matches) workloads[m.workload]++;
  return {
    universities: data.universities.length,
    hostCourses: data.hostCourses.length,
    english: data.hostCourses.filter((h) => h.language === 'en').length,
    unknownLanguage: data.hostCourses.filter((h) => h.language === 'unknown').length,
    sourcedFacts: data.universities.reduce((n, u) => n + Object.values(u.provenance).filter((p) => p !== undefined).length, 0),
    ectsUniversities: data.universities.filter((u) => u.creditSystem === 'ECTS').length,
    creditSystemKnown: data.universities.filter((u) => u.creditSystem !== null).length,
    catalogsRead: new Set(data.hostCourses.map((h) => h.universityId)).size,
    polyCourses: data.polyCourses.length,
    gridCourses: grids.length,
    notions: grids.reduce((a, b) => a + b, 0),
    minNotions: grids.length > 0 ? Math.min(...grids) : 0,
    maxNotions: grids.length > 0 ? Math.max(...grids) : 0,
    comparedPairs: grids.length * data.hostCourses.length,
    matches: data.matches.length,
    levels: tallyLevels(data.matches),
    workloads,
    titleOnly: data.matches.filter((m) => m.textUsed === LEVEL_RULES.titleOnly.textUsed).length,
    universitiesWithMatches: new Set(data.matches.map((m) => universityOfHost.get(m.hostCourseId)).filter((id) => id !== undefined)).size,
    polyWithMatches: new Set(data.matches.map((m) => m.polySigle)).size,
  };
}

/** Catalogue d'une université : lu, non public, ou public mais sans aucun cours en base cette année. */
export type CatalogStatus = 'ok' | 'catalogue_non_public' | 'catalogue_non_lu';

export interface UniversityTally {
  university: University;
  levels: LevelTally;
  total: number;
  /** Cours d'accueil publiés de l'université. */
  hostCourses: number;
  status: CatalogStatus;
}

/** Correspondances de chaque université : le plus d'élevées d'abord, puis de moyennes, puis de faibles. */
export function tallyByUniversity(data: SiteData): UniversityTally[] {
  const universityOfHost = new Map(data.hostCourses.map((h) => [h.id, h.universityId]));
  const tallies = new Map(data.universities.map((u) => [u.id, emptyTally()]));
  for (const m of data.matches) {
    const id = universityOfHost.get(m.hostCourseId);
    const tally = id === undefined ? undefined : tallies.get(id);
    if (tally) tally[m.level]++;
  }
  const unread = new Set(data.meta.unreadCatalogs);
  return data.universities
    .map((university): UniversityTally => {
      const levels = tallies.get(university.id) ?? emptyTally();
      return {
        university,
        levels,
        total: levels.elevee + levels.moyenne + levels.faible,
        hostCourses: data.hostCourses.filter((h) => h.universityId === university.id).length,
        status: !university.catalogPublic ? 'catalogue_non_public' : unread.has(university.id) ? 'catalogue_non_lu' : 'ok',
      };
    })
    .sort(
      (a, b) =>
        b.levels.elevee - a.levels.elevee ||
        b.levels.moyenne - a.levels.moyenne ||
        b.levels.faible - a.levels.faible ||
        a.university.name.localeCompare(b.university.name, 'fr'),
    );
}

/** Ligne du tableau des niveaux où tombe une part de notions trouvées. */
export function bandRow(score: number): LevelRuleRow {
  const row = LEVEL_RULES.rows.find((r) => score >= r.minScore && (r.belowScore === null || score < r.belowScore));
  if (row === undefined) throw new Error(`Part de notions hors du tableau : ${score}`);
  return row;
}

/** Niveau que donne le tableau : bande de contenu, charge, puis plafond du titre seul. */
export function ruleLevel(m: Pick<MatchOut, 'contentScore' | 'workload' | 'textUsed'>): { level: Level | null; capped: boolean } {
  const row = bandRow(m.contentScore);
  const level = m.workload === 'conforme' ? row.conforme : row.nonConforme;
  const max = LEVEL_RULES.titleOnly.maxLevel;
  if (m.textUsed === LEVEL_RULES.titleOnly.textUsed && level !== null && RANK[level] > RANK[max]) return { level: max, capped: true };
  return { level, capped: false };
}

/** D'où vient la charge comparée : ECTS publiés, heures de contact publiées, ou crédits × heures par crédit. */
export type HoursSource = 'ects' | 'heures_publiees' | 'heures_par_credit' | 'inconnue';

/** Comparaison de charge d'une paire, comme la fait la chaîne (pipeline/compare/compare.ts). */
export function workloadOf(
  meta: SiteData['meta'],
  poly: Pick<PolyCourse, 'credits' | 'triplet'>,
  host: Pick<HostCourseOut, 'credits' | 'contactHours'>,
  university: Pick<University, 'creditSystem' | 'contactHoursPerCredit'>,
): { explanation: WorkloadExplanation; source: HoursSource } {
  if (university.creditSystem === 'ECTS') {
    const explanation = explainWorkload({ system: 'ECTS', hostEcts: host.credits, polyCredits: poly.credits }, meta.workloadTolerance);
    return { explanation, source: host.credits === null ? 'inconnue' : 'ects' };
  }
  const hours = hostContactHours(host, university.contactHoursPerCredit);
  const explanation = explainWorkload(
    { system: 'local', hostContactHours: hours, polyTriplet: poly.triplet, polyWeeks: meta.polyWeeks },
    meta.workloadTolerance,
  );
  const source: HoursSource = host.contactHours !== null ? 'heures_publiees' : hours !== null ? 'heures_par_credit' : 'inconnue';
  return { explanation, source };
}

export interface WorkedExample {
  match: MatchOut;
  poly: PolyCourseOut;
  host: HostCourseOut;
  university: University;
  /** Notions de la grille trouvées, puis manquantes, en français. */
  found: string[];
  missing: string[];
  band: LevelRuleRow;
  workload: WorkloadExplanation;
  hoursSource: HoursSource;
  /** Niveau lu dans le tableau des niveaux : celui de la paire. */
  level: Level | null;
  capped: boolean;
}

/**
 * Exemple de calcul : la correspondance la plus forte des données (niveau, puis part des notions trouvées, puis
 * nombre de notions), ou nulle sans correspondance.
 */
export function workedExample(data: SiteData): WorkedExample | null {
  const polyBySigle = new Map(data.polyCourses.map((p) => [p.sigle, p]));
  const hostById = new Map(data.hostCourses.map((h) => [h.id, h]));
  const universityById = new Map(data.universities.map((u) => [u.id, u]));
  const candidates = data.matches
    .map((match) => {
      const host = hostById.get(match.hostCourseId);
      return { match, host, poly: polyBySigle.get(match.polySigle), university: host && universityById.get(host.universityId) };
    })
    .filter((c): c is { match: MatchOut; host: HostCourseOut; poly: PolyCourseOut; university: University } =>
      Boolean(c.host && c.poly && c.university),
    )
    .sort(
      (a, b) =>
        RANK[b.match.level] - RANK[a.match.level] ||
        b.match.contentScore - a.match.contentScore ||
        b.match.notionsFound.length - a.match.notionsFound.length ||
        a.match.polySigle.localeCompare(b.match.polySigle) ||
        a.host.code.localeCompare(b.host.code),
    );
  const best = candidates[0];
  if (best === undefined) return null;
  const { match, host, poly, university } = best;
  const labels = new Map((data.notions[poly.sigle] ?? []).map((n) => [n.id, n.fr]));
  const label = (id: string) => labels.get(id) ?? id;
  const { explanation, source } = workloadOf(data.meta, poly, host, university);
  const { level, capped } = ruleLevel(match);
  return {
    match,
    poly,
    host,
    university,
    found: match.notionsFound.map(label),
    missing: match.notionsMissing.map(label),
    band: bandRow(match.contentScore),
    workload: explanation,
    hoursSource: source,
    level,
    capped,
  };
}

/** Faits d'université qui illustrent le mieux la chaîne des sources, dans l'ordre de préférence. */
const EXAMPLE_FACTS: readonly UniversityFact[] = ['contactHoursPerCredit', 'creditSystem', 'terms.fall.start', 'terms.spring.start', 'name'];

export interface ProvenanceExample {
  university: University;
  fact: UniversityFact;
  provenance: Provenance;
}

/**
 * Un fait sourcé réel, pour illustrer la chaîne : de préférence celui de l'université de l'exemple de calcul, et
 * jamais un fait périmé.
 */
export function provenanceExample(data: SiteData, preferred?: University): ProvenanceExample | null {
  const others = data.universities
    .filter((u) => u.id !== preferred?.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  for (const university of preferred ? [preferred, ...others] : others) {
    for (const fact of EXAMPLE_FACTS) {
      const provenance = university.provenance[fact];
      if (provenance && !provenance.stale) return { university, fact, provenance };
    }
  }
  return null;
}

export interface DatedDescriptions {
  university: University;
  /** Année du catalogue d'où viennent les descriptions. */
  year: string;
  courses: number;
}

/** Cours dont la description vient d'un catalogue plus ancien que la liste des cours, par université et par année. */
export function datedDescriptions(data: SiteData): DatedDescriptions[] {
  const counts = new Map<string, DatedDescriptions>();
  const universityById = new Map(data.universities.map((u) => [u.id, u]));
  for (const h of data.hostCourses) {
    const university = universityById.get(h.universityId);
    if (h.descriptionsDated === undefined || university === undefined) continue;
    const key = `${h.universityId} ${h.descriptionsDated}`;
    const entry = counts.get(key) ?? { university, year: h.descriptionsDated, courses: 0 };
    entry.courses++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => a.university.name.localeCompare(b.university.name, 'fr') || a.year.localeCompare(b.year));
}

/** Domaine d'une adresse, sans « www. » ; l'adresse telle quelle si elle ne se lit pas. */
export function hostName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
