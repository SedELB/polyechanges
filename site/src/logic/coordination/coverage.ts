import type { PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { Level, University } from '../../../../shared/types';
import type { Candidate } from '../rank';
import {
  catalogStatus,
  comparableCourses,
  compareCandidates,
  compareUniversities,
  selectMatches,
  type CatalogStatus,
  type CycleFilter,
  type TermFilter,
} from './selection';

export interface CoverageOptions {
  term: TermFilter;
  cycle: CycleFilter;
}

export interface CoverageColumn {
  university: University;
  status: CatalogStatus;
}

/** Case de la matrice : les candidats d'un cours de Poly dans une université. */
export interface CoverageCell {
  /** Premier des candidats, null s'il n'y en a aucun. */
  best: Candidate | null;
  /**
   * Tous les candidats, sans attribution exclusive (contrairement au classement) : niveau décroissant, contenu couvert
   * décroissant, puis code du cours d'accueil.
   */
  candidates: Candidate[];
  /** Nombre de candidats par niveau. */
  counts: Record<Level, number>;
}

export interface Coverage {
  /** Cours de Poly comparés qui ont une grille de notions, triés par sigle. */
  rows: PolyCourseOut[];
  /**
   * Universités, sauf celles au catalogue non lu sans aucun cours publié : pays (CN, JP, KR, TW, puis les autres),
   * puis nom en ordre français.
   */
  columns: CoverageColumn[];
  /** Case par sigle, puis par identifiant d'université ; chaque case existe, même vide. */
  cells: Record<string, Record<string, CoverageCell>>;
}

const noLevels = (): Record<Level, number> => ({ elevee: 0, moyenne: 0, faible: 0 });

function toCell(candidates: Candidate[]): CoverageCell {
  const sorted = [...candidates].sort(compareCandidates);
  const counts = noLevels();
  for (const c of sorted) counts[c.match.level] += 1;
  return { best: sorted[0] ?? null, candidates: sorted, counts };
}

/**
 * Matrice cours de Poly × universités : chaque case donne tous les candidats du cours dans l'université, pour le
 * trimestre et le cycle choisis (un cours sans trimestre publié est gardé et signalé, comme dans le classement).
 */
export function buildCoverage(data: SiteData, opts: CoverageOptions): Coverage {
  const rows = comparableCourses(data);
  const bySigle = new Map<string, Map<string, Candidate[]>>();
  for (const { candidate, poly, university } of selectMatches(data, opts)) {
    const byUniversity = bySigle.get(poly.sigle) ?? new Map<string, Candidate[]>();
    bySigle.set(poly.sigle, byUniversity);
    const list = byUniversity.get(university.id) ?? [];
    byUniversity.set(university.id, list);
    list.push(candidate);
  }
  // Une université au catalogue non lu dont aucun cours n'est publié n'aurait qu'une colonne de « n.d. » : elle est
  // laissée hors de la matrice (les 121 universités ajoutées depuis MoveOn), quel que soit le trimestre choisi.
  const withCourses = new Set(data.hostCourses.map((c) => c.universityId));
  const columns = [...data.universities]
    .sort(compareUniversities)
    .map((university): CoverageColumn => ({ university, status: catalogStatus(university, data.meta.unreadCatalogs) }))
    .filter(({ university, status }) => status !== 'catalogue_non_lu' || withCourses.has(university.id));

  const cells = Object.fromEntries(
    rows.map((row) => [
      row.sigle,
      Object.fromEntries(columns.map(({ university }) => [university.id, toCell(bySigle.get(row.sigle)?.get(university.id) ?? [])])),
    ]),
  );
  return { rows, columns, cells };
}

export interface UniversityCoverage {
  /** Cours de Poly qui ont au moins un candidat dans l'université. */
  coveredSigles: number;
  /** Cours de Poly couverts, comptés selon le niveau de leur meilleur candidat. */
  best: Record<Level, number>;
}

export interface SigleCoverage {
  /** Universités où le cours de Poly a au moins un candidat. */
  universitiesCovered: number;
}

export interface CoverageSummary {
  byUniversity: Record<string, UniversityCoverage>;
  bySigle: Record<string, SigleCoverage>;
}

/** Totaux de la matrice : par université (colonne) et par cours de Poly (ligne). */
export function coverageSummary(coverage: Coverage): CoverageSummary {
  const best = (sigle: string, universityId: string) => coverage.cells[sigle]?.[universityId]?.best ?? null;

  const byUniversity = Object.fromEntries(
    coverage.columns.map(({ university }): [string, UniversityCoverage] => {
      const levels = noLevels();
      let coveredSigles = 0;
      for (const row of coverage.rows) {
        const candidate = best(row.sigle, university.id);
        if (candidate === null) continue;
        coveredSigles += 1;
        levels[candidate.match.level] += 1;
      }
      return [university.id, { coveredSigles, best: levels }];
    }),
  );

  const bySigle = Object.fromEntries(
    coverage.rows.map((row): [string, SigleCoverage] => [
      row.sigle,
      { universitiesCovered: coverage.columns.filter(({ university }) => best(row.sigle, university.id) !== null).length },
    ]),
  );

  return { byUniversity, bySigle };
}
