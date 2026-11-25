import { countryShortName } from '../../logic/countries';
import { useEffect, useId, useMemo, useRef, useState, type Ref } from 'react';
import type { PolyCourseOut, SiteData } from '../../../../shared/siteData';
import type { Level, University, Workload } from '../../../../shared/types';
import { shortName } from '../../content/coordination/universites';
import { pairsCsv } from '../../logic/coordination/csv';
import { LEVEL_LABEL, WORKLOAD_LABEL, termsLabel } from '../../logic/coordination/labels';
import { pairRows, sortRows, type PairRow, type PairSortKey, type SortDirection } from '../../logic/coordination/pairs';
import type { CycleFilter, TermFilter } from '../../logic/coordination/selection';
import { CYCLE_LABEL } from '../../logic/format';
import { LevelBadge } from '../../ui';
import { downloadText, pairsFileName } from './download';
import { LEVELS, WORKLOADS, capitalize, count, formatInt, formatPercent } from './text';

/** Filtres propres au tableau ; une valeur vide ne filtre pas. */
export interface PairsFilters {
  sigle: string;
  universityId: string;
  level: Level | '';
  workload: Workload | '';
  query: string;
}

export const NO_PAIRS_FILTERS: PairsFilters = { sigle: '', universityId: '', level: '', workload: '', query: '' };

/** Lignes par page du tableau. */
export const PAGE_SIZE = 50;

/** Délai entre la dernière frappe dans un filtre et l’annonce du nombre de lignes. */
const ANNOUNCE_DELAY_MS = 400;

type ColumnId = 'poly' | 'university' | 'host' | 'level' | 'content' | 'workload' | 'cycle' | 'terms';

interface SortableColumn {
  id: ColumnId;
  label: string;
  /** Sens du premier clic : le plus probable d’abord pour le niveau, le contenu et la charge. */
  first: SortDirection;
  /** Colonne de `sortRows` ; sans elle, tri par nom court d’université. */
  key?: PairSortKey;
  numeric?: boolean;
}

const COLUMNS: readonly SortableColumn[] = [
  { id: 'poly', label: 'Cours Poly', first: 'asc', key: 'polySigle' },
  { id: 'university', label: 'Université', first: 'asc' },
  { id: 'host', label: 'Cours d’accueil', first: 'asc', key: 'hostCode' },
  { id: 'level', label: 'Niveau', first: 'desc', key: 'level' },
  { id: 'content', label: 'Contenu couvert', first: 'desc', key: 'contentScore', numeric: true },
  { id: 'workload', label: 'Charge', first: 'desc', key: 'workload' },
  { id: 'cycle', label: 'Cycle', first: 'asc', key: 'hostCycle' },
  { id: 'terms', label: 'Trimestres', first: 'asc', key: 'hostTerms' },
];

export interface PairsSort {
  column: ColumnId;
  direction: SortDirection;
}

/** Ordre par défaut des lignes : par cours de Poly, puis niveau et contenu décroissants (ordre de `pairRows`). */
export const DEFAULT_SORT: PairsSort = { column: 'poly', direction: 'asc' };

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });

/** Lignes triées sur une colonne du tableau, de façon stable. */
export function sortPairs(rows: readonly PairRow[], sort: PairsSort, names: ReadonlyMap<string, string>): PairRow[] {
  const column = COLUMNS.find((c) => c.id === sort.column) ?? COLUMNS[0]!;
  if (column.key) return sortRows(rows, column.key, sort.direction);
  const sign = sort.direction === 'asc' ? 1 : -1;
  const name = (row: PairRow) => names.get(row.universityId) ?? row.universityName;
  return [...rows].sort((a, b) => sign * collator.compare(name(a), name(b)));
}

const DIRECTION_TEXT: Record<SortDirection, string> = { asc: 'croissant', desc: 'décroissant' };

/** « lignes 51 à 100 sur 489 ». */
const rangeText = (page: number, total: number) =>
  `lignes ${formatInt(page * PAGE_SIZE + 1)} à ${formatInt(Math.min(total, (page + 1) * PAGE_SIZE))} sur ${formatInt(total)}`;

export interface PairsSectionProps {
  data: SiteData;
  term: TermFilter;
  cycle: CycleFilter;
  today: Date;
  /** Cours de Poly comparés, dans l’ordre de la matrice. */
  courses: readonly PolyCourseOut[];
  /** Universités, dans l’ordre de la matrice (pays, puis nom). */
  universities: readonly University[];
  /** Résumé des réglages communs : « Départ à l’automne, tous les cycles ». */
  settings: string;
  filters: PairsFilters;
  onFiltersChange: (filters: PairsFilters) => void;
  /** Ligne du nombre de correspondances, qui reçoit le focus quand une case de la matrice y renvoie. */
  statusRef: Ref<HTMLParagraphElement>;
  announce: (message: string) => void;
}

/**
 * Tableau des correspondances : filtres (cours, université, niveau, charge, recherche), colonnes triables, pages de
 * 50 lignes et export CSV des lignes filtrées, dans l’ordre affiché.
 */
export function PairsSection({
  data,
  term,
  cycle,
  today,
  courses,
  universities,
  settings,
  filters,
  onFiltersChange,
  statusRef,
  announce,
}: PairsSectionProps) {
  const id = useId();
  const names = useMemo(() => new Map(universities.map((u) => [u.id, shortName(u)])), [universities]);
  const rows = useMemo(
    () =>
      pairRows(data, {
        term,
        cycle,
        sigles: filters.sigle ? [filters.sigle] : [],
        universityIds: filters.universityId ? [filters.universityId] : [],
        levels: filters.level ? [filters.level] : [],
        workloads: filters.workload ? [filters.workload] : [],
        query: filters.query,
      }),
    [data, term, cycle, filters],
  );

  const [sort, setSort] = useState<PairsSort>(DEFAULT_SORT);
  const sorted = useMemo(() => sortPairs(rows, sort, names), [rows, sort, names]);

  // Une nouvelle sélection ou un nouveau tri ramène à la première page.
  const selectionKey = JSON.stringify([term, cycle, filters, sort]);
  const [paging, setPaging] = useState({ key: selectionKey, page: 0 });
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = paging.key === selectionKey ? Math.min(paging.page, pages - 1) : 0;
  const visible = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const boxRef = useRef<HTMLDivElement>(null);
  const goTo = (next: number) => {
    if (next < 0 || next >= pages || next === page) return;
    setPaging({ key: selectionKey, page: next });
    if (boxRef.current) boxRef.current.scrollTop = 0;
    announce(`Page ${next + 1} sur ${pages} : ${rangeText(next, sorted.length)}.`);
  };

  const toggleSort = (column: SortableColumn) => {
    const direction = sort.column === column.id ? (sort.direction === 'asc' ? 'desc' : 'asc') : column.first;
    setSort({ column: column.id, direction });
    announce(`Tableau trié par ${column.label.toLowerCase()}, ordre ${DIRECTION_TEXT[direction]}.`);
  };

  // Nombre de lignes annoncé après un changement de filtre (une fois la frappe finie), sauf si le focus est déjà sur
  // la ligne qui le donne.
  const filtersKey = JSON.stringify(filters);
  const announced = useRef(filtersKey);
  const total = sorted.length;
  const ownStatus = useRef<HTMLParagraphElement | null>(null);
  useEffect(() => {
    if (announced.current === filtersKey) return;
    const timer = setTimeout(() => {
      announced.current = filtersKey;
      if (ownStatus.current && document.activeElement === ownStatus.current) return;
      announce(total === 0 ? 'Aucune correspondance pour ces filtres.' : `${count(total, 'correspondance')} pour ces filtres.`);
    }, ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [filtersKey, total, announce]);

  const set = <K extends keyof PairsFilters>(key: K, value: PairsFilters[K]) => onFiltersChange({ ...filters, [key]: value });
  const filtered = filtersKey !== JSON.stringify(NO_PAIRS_FILTERS);

  const exportCsv = () => {
    if (sorted.length === 0) return;
    const fileName = pairsFileName(data.meta.criterionVersion, today);
    downloadText(fileName, pairsCsv(sorted, data.meta));
    announce(`Export lancé : ${fileName}, ${count(sorted.length, 'ligne')}.`);
  };

  const sortColumn = COLUMNS.find((c) => c.id === sort.column)!;
  const byCountry = universities.reduce<{ code: University['countryCode']; list: University[] }[]>((groups, u) => {
    const last = groups.at(-1);
    if (last && last.code === u.countryCode) last.list.push(u);
    else groups.push({ code: u.countryCode, list: [u] });
    return groups;
  }, []);

  return (
    <>
      <div className="coord-filters card">
        <div className="coord-filters__grid">
          <div className="coord-field">
            <label htmlFor={`${id}-cours`} className="coord-field__label">
              Cours de Poly
            </label>
            <span className="coord-select">
              <select id={`${id}-cours`} value={filters.sigle} onChange={(e) => set('sigle', e.target.value)}>
                <option value="">Tous les cours</option>
                {courses.map((c) => (
                  <option key={c.sigle} value={c.sigle}>{`${c.sigle} · ${c.title}`}</option>
                ))}
              </select>
            </span>
          </div>
          <div className="coord-field">
            <label htmlFor={`${id}-universite`} className="coord-field__label">
              Université
            </label>
            <span className="coord-select">
              <select id={`${id}-universite`} value={filters.universityId} onChange={(e) => set('universityId', e.target.value)}>
                <option value="">Toutes les universités</option>
                {byCountry.map((group) => (
                  <optgroup key={group.code} label={countryShortName(group.code)}>
                    {group.list.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </span>
          </div>
          <div className="coord-field">
            <label htmlFor={`${id}-niveau`} className="coord-field__label">
              Niveau
            </label>
            <span className="coord-select">
              <select id={`${id}-niveau`} value={filters.level} onChange={(e) => set('level', e.target.value as Level | '')}>
                <option value="">Tous les niveaux</option>
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {capitalize(LEVEL_LABEL[level])}
                  </option>
                ))}
              </select>
            </span>
          </div>
          <div className="coord-field">
            <label htmlFor={`${id}-charge`} className="coord-field__label">
              Charge
            </label>
            <span className="coord-select">
              <select id={`${id}-charge`} value={filters.workload} onChange={(e) => set('workload', e.target.value as Workload | '')}>
                <option value="">Toutes les charges</option>
                {WORKLOADS.map((workload) => (
                  <option key={workload} value={workload}>
                    {capitalize(WORKLOAD_LABEL[workload])}
                  </option>
                ))}
              </select>
            </span>
          </div>
          <div className="coord-field coord-field--search">
            <label htmlFor={`${id}-recherche`} className="coord-field__label">
              Recherche
            </label>
            <span className="coord-search">
              <input
                id={`${id}-recherche`}
                type="search"
                className="coord-input"
                value={filters.query}
                placeholder="database, INF3710…"
                aria-describedby={`${id}-recherche-aide`}
                onChange={(e) => set('query', e.target.value)}
              />
            </span>
            <p id={`${id}-recherche-aide`} className="coord-field__hint">
              Code ou mot d’un titre, à Poly ou à l’université d’accueil ; accents et majuscules sont ignorés.
            </p>
          </div>
        </div>

        <div className="coord-filters__bar">
          <p
            className="coord-filters__status"
            tabIndex={-1}
            ref={(el) => {
              ownStatus.current = el;
              if (typeof statusRef === 'function') statusRef(el);
              else if (statusRef) statusRef.current = el;
            }}
          >
            <strong>{count(total, 'correspondance')}</strong>
            {total > PAGE_SIZE && <span>{` · ${rangeText(page, total)}`}</span>}
            <span className="coord-filters__settings">{` · ${settings}`}</span>
          </p>
          <div className="coord-filters__actions">
            {filtered && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onFiltersChange(NO_PAIRS_FILTERS)}>
                Effacer les filtres
              </button>
            )}
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              aria-disabled={total === 0 ? 'true' : undefined}
              aria-describedby={`${id}-csv`}
              onClick={exportCsv}
            >
              Exporter en CSV
            </button>
          </div>
        </div>
        <p id={`${id}-csv`} className="coord-filters__note small">
          {`Le fichier reprend les ${count(total, 'ligne')} filtrées, dans l’ordre du tableau. Il s’ouvre dans Excel : séparateur point-virgule, encodage UTF-8 ; sa première ligne rappelle que le projet est non officiel et que les niveaux ne sont pas vérifiés.`}
        </p>
      </div>

      {total === 0 ? (
        <p className="notice coord-pairs__empty">
          Aucune correspondance pour ces filtres et ces réglages : effacez un filtre ou changez le trimestre ou le cycle.
        </p>
      ) : (
        <div className="coord-pairs" ref={boxRef}>
          <table className="table coord-pairs__table">
            <caption className="visually-hidden">
              {`Correspondances, triées par ${sortColumn.label.toLowerCase()} en ordre ${DIRECTION_TEXT[sort.direction]} ; page ${page + 1} sur ${pages}.`}
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className={column.numeric ? 'num' : undefined}
                    aria-sort={sort.column === column.id ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    <button
                      type="button"
                      className="coord-sort"
                      data-sorted={sort.column === column.id ? sort.direction : undefined}
                      onClick={() => toggleSort(column)}
                    >
                      {column.label}
                      <span className="coord-sort__icon" aria-hidden="true" />
                    </button>
                  </th>
                ))}
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={`${row.polySigle}|${row.hostCourseId}`}>
                  <td>
                    <span className="coord-code">{row.polySigle}</span>
                    <span className="coord-sub coord-sub--ink">{row.polyTitle}</span>
                  </td>
                  <td>
                    <span className="coord-code" title={row.universityName}>
                      {names.get(row.universityId) ?? row.universityName}
                    </span>
                    <span className="coord-sub">{countryShortName(row.countryCode)}</span>
                  </td>
                  <td>
                    <span className="coord-code">{row.hostCode}</span>
                    <span className="coord-sub coord-sub--ink">{row.hostTitle}</span>
                    {row.textUsed === 'titre' && <span className="coord-sub">comparé sur le titre seul</span>}
                  </td>
                  <td>
                    <LevelBadge level={row.level} />
                  </td>
                  <td className="num">
                    {formatPercent(row.contentScore)}
                    <span className="coord-sub">{`${row.notionsFound} sur ${row.notionsTotal}`}</span>
                  </td>
                  <td>{capitalize(WORKLOAD_LABEL[row.workload])}</td>
                  <td>
                    <span className="cycle" data-cycle={row.hostCycle}>
                      {CYCLE_LABEL[row.hostCycle]}
                    </span>
                  </td>
                  <td>{capitalize(termsLabel(row.hostTerms))}</td>
                  <td>
                    <a href={row.sourceUrl} target="_blank" rel="noreferrer">
                      Page<span className="visually-hidden">{` du cours ${row.hostCode} (nouvel onglet)`}</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="coord-pager" aria-label="Pages du tableau des correspondances">
          <button
            type="button"
            className="btn btn--ghost btn--sm coord-pager__prev"
            aria-disabled={page === 0 ? 'true' : undefined}
            onClick={() => goTo(page - 1)}
          >
            Précédente<span className="visually-hidden"> page</span>
          </button>
          <p className="coord-pager__info">{`Page ${page + 1} sur ${pages}`}</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm coord-pager__next"
            aria-disabled={page === pages - 1 ? 'true' : undefined}
            onClick={() => goTo(page + 1)}
          >
            Suivante<span className="visually-hidden"> page</span>
          </button>
        </nav>
      )}
    </>
  );
}
