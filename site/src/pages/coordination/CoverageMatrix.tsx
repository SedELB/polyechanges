import { countryShortName } from '../../logic/countries';
import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { CountryCode } from '../../../../shared/types';
import type { Coverage, CoverageCell, CoverageColumn, CoverageSummary } from '../../logic/coordination/coverage';
import { LEVEL_LABEL } from '../../logic/coordination/labels';
import { shortName } from '../../content/coordination/universites';
import { LEVEL_LETTER, count, formatInt } from './text';
import { cellKey, type CellRef } from './view';

/** Raison d’une colonne sans cours connus, quand le catalogue n’a pas été lu. */
export const STATUS_TEXT: Record<Exclude<CoverageColumn['status'], 'ok'>, string> = {
  catalogue_non_public: 'catalogue non public',
  catalogue_non_lu: 'catalogue non lu cette année',
};

interface CountryGroup {
  code: CountryCode;
  columns: CoverageColumn[];
}

function groupByCountry(columns: readonly CoverageColumn[]): CountryGroup[] {
  const groups: CountryGroup[] = [];
  for (const column of columns) {
    const last = groups.at(-1);
    if (last && last.code === column.university.countryCode) last.columns.push(column);
    else groups.push({ code: column.university.countryCode, columns: [column] });
  }
  return groups;
}

/** Nom lu d’une case : « INF3710 · Taiwan Tech : élevée, 3 candidats ». */
export function cellLabel(sigle: string, universityShortName: string, cell: CoverageCell): string {
  const best = cell.best ? LEVEL_LABEL[cell.best.match.level] : 'aucun candidat';
  return `${sigle} · ${universityShortName} : ${best}, ${count(cell.candidates.length, 'candidat')}`;
}

/** Pastille d’une case : lettre du meilleur niveau et nombre de candidats. */
export function LevelChip({ cell }: { cell: CoverageCell }) {
  if (!cell.best) return null;
  return (
    <span className="coord-chip" data-level={cell.best.match.level} aria-hidden="true">
      <span className="coord-chip__letter">{LEVEL_LETTER[cell.best.match.level]}</span>
      <span className="coord-chip__count">{formatInt(cell.candidates.length)}</span>
    </span>
  );
}

/** Légende de la matrice : les trois pastilles, la case vide et, s’il y en a, les catalogues non lus. */
export function MatrixLegend({ unknownCatalogs }: { unknownCatalogs: boolean }) {
  const legendId = useId();
  return (
    <div className="coord-legend">
      <div className="coord-legend__row">
      <p className="coord-legend__title" id={legendId}>
        Meilleur niveau de la case :
      </p>
      <ul className="coord-legend__items" aria-labelledby={legendId}>
        {(['elevee', 'moyenne', 'faible'] as const).map((level) => (
          <li key={level}>
            <span className="coord-chip" data-level={level} aria-hidden="true">
              <span className="coord-chip__letter">{LEVEL_LETTER[level]}</span>
            </span>
            {LEVEL_LABEL[level]}
          </li>
        ))}
        <li>
          <span className="coord-legend__empty" aria-hidden="true">
            —
          </span>
          aucun candidat
        </li>
        {unknownCatalogs && (
          <li>
            <span className="coord-legend__empty" aria-hidden="true">
              n.d.
            </span>
            catalogue non public ou non lu cette année
          </li>
        )}
      </ul>
      </div>
      <p className="small">
        Le chiffre qui suit la lettre compte les cours de l’université candidats pour ce cours de Poly, tous niveaux
        confondus.
      </p>
      <p className="small coord-legend__keys">
        Au clavier : Tab entre dans la matrice, les flèches passent d’une case à l’autre, Entrée ouvre le détail.
      </p>
    </div>
  );
}

type Move = 'left' | 'right' | 'up' | 'down' | 'rowStart' | 'rowEnd' | 'first' | 'last';

function moveFor(event: KeyboardEvent): Move | null {
  switch (event.key) {
    case 'ArrowLeft':
      return 'left';
    case 'ArrowRight':
      return 'right';
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'Home':
      return event.ctrlKey ? 'first' : 'rowStart';
    case 'End':
      return event.ctrlKey ? 'last' : 'rowEnd';
    default:
      return null;
  }
}

/** Case suivante qui a des candidats, dans la direction demandée ; null au bord de la matrice. */
function nextCell(filled: readonly (readonly boolean[])[], r: number, c: number, move: Move): [number, number] | null {
  const rows = filled.length;
  const cols = filled[0]?.length ?? 0;
  const scan = (cells: [number, number][]) => cells.find(([i, j]) => filled[i]![j]) ?? null;
  const range = (from: number, to: number) => {
    const out: number[] = [];
    for (let i = from; from <= to ? i <= to : i >= to; i += from <= to ? 1 : -1) out.push(i);
    return out;
  };
  switch (move) {
    case 'right':
      return c + 1 < cols ? scan(range(c + 1, cols - 1).map((j) => [r, j])) : null;
    case 'left':
      return c > 0 ? scan(range(c - 1, 0).map((j) => [r, j])) : null;
    case 'down':
      return r + 1 < rows ? scan(range(r + 1, rows - 1).map((i) => [i, c])) : null;
    case 'up':
      return r > 0 ? scan(range(r - 1, 0).map((i) => [i, c])) : null;
    case 'rowStart':
      return scan(range(0, cols - 1).map((j) => [r, j]));
    case 'rowEnd':
      return scan(range(cols - 1, 0).map((j) => [r, j]));
    case 'first':
      return scan(range(0, rows - 1).flatMap((i) => range(0, cols - 1).map((j): [number, number] => [i, j])));
    case 'last':
      return scan(range(rows - 1, 0).flatMap((i) => range(cols - 1, 0).map((j): [number, number] => [i, j])));
  }
}

export interface CoverageMatrixProps {
  coverage: Coverage;
  summary: CoverageSummary;
  /** Résumé des réglages, repris dans la légende du tableau : « Départ à l’automne, tous les cycles ». */
  settings: string;
  /** Case dont le détail est ouvert. */
  selected: CellRef | null;
  /** Identifiant du panneau de détail que les cases ouvrent. */
  detailId: string;
  onToggle: (cell: CellRef) => void;
  /** Boutons des cases, par clé de case : la page y rend le focus à la fermeture du détail. */
  cellButtons: Map<string, HTMLButtonElement>;
}

/**
 * Matrice cours de Poly × universités, regroupées par pays : chaque case qui a des candidats est un bouton (pastille
 * du meilleur niveau et nombre de candidats) qui ouvre le détail sous la matrice. En-têtes et première colonne restent
 * visibles au défilement. Au clavier, la matrice n’est qu’un arrêt de tabulation : les flèches passent d’une case à
 * l’autre (Début, Fin, Ctrl+Début, Ctrl+Fin aussi), Entrée ou Espace ouvre le détail.
 */
export function CoverageMatrix({ coverage, summary, settings, selected, detailId, onToggle, cellButtons }: CoverageMatrixProps) {
  const captionId = useId();
  const groups = groupByCountry(coverage.columns);
  // Première colonne de chaque pays après le premier : un filet la sépare du pays précédent.
  const groupStarts = new Set<number>();
  groups.reduce((start, group) => {
    if (start > 0) groupStarts.add(start);
    return start + group.columns.length;
  }, 0);

  const filled = coverage.rows.map((row) => coverage.columns.map(({ university }) => coverage.cells[row.sigle]![university.id]!.best !== null));
  const keyAt = (r: number, c: number): string => cellKey({ sigle: coverage.rows[r]!.sigle, universityId: coverage.columns[c]!.university.id });

  // Case qui reçoit la tabulation : la dernière touchée si elle a encore des candidats, sinon la première.
  const [active, setActive] = useState<string | null>(null);
  const filledKeys = new Set<string>();
  filled.forEach((row, r) => row.forEach((isFilled, c) => isFilled && filledKeys.add(keyAt(r, c))));
  const firstFilled = nextCell(filled, 0, 0, 'first');
  const tabStop = active !== null && filledKeys.has(active) ? active : firstFilled ? keyAt(...firstFilled) : null;

  const onKeyDown = (event: KeyboardEvent<HTMLTableSectionElement>) => {
    const move = moveFor(event);
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-r]');
    if (!move || !target) return;
    event.preventDefault();
    const next = nextCell(filled, Number(target.dataset.r), Number(target.dataset.c), move);
    if (!next) return;
    const key = keyAt(...next);
    setActive(key);
    cellButtons.get(key)?.focus();
  };

  const coveredCells = Object.values(summary.byUniversity).reduce((sum, u) => sum + u.coveredSigles, 0);
  const style = { '--coord-unis': coverage.columns.length } as CSSProperties;

  return (
    // Sans case à atteindre au clavier, le cadre reçoit lui-même le focus, pour défiler avec les flèches.
    <div className="coord-matrix" style={style} role="region" aria-labelledby={captionId} tabIndex={tabStop === null ? 0 : undefined}>
      <table className="coord-matrix__table">
        <caption id={captionId} className="visually-hidden">
          {`Matrice de couverture : meilleur niveau et nombre de candidats par cours de Poly et par université. ${settings}.`}
        </caption>
        <colgroup>
          <col className="coord-matrix__col-course" />
        </colgroup>
        {groups.map((group) => (
          <colgroup key={group.code} span={group.columns.length} />
        ))}
        <thead>
          <tr className="coord-matrix__countries">
            <th scope="col" rowSpan={2} className="coord-matrix__corner">
              Cours de Poly
            </th>
            {groups.map((group, g) => (
              <th
                key={group.code}
                scope="colgroup"
                colSpan={group.columns.length}
                className="coord-matrix__country"
                data-group-start={g > 0 ? 'true' : undefined}
              >
                {countryShortName(group.code)}
              </th>
            ))}
          </tr>
          <tr className="coord-matrix__universities">
            {coverage.columns.map(({ university, status }, c) => (
              <th
                key={university.id}
                scope="col"
                className="coord-matrix__university"
                data-group-start={groupStarts.has(c) ? 'true' : undefined}
                title={status === 'ok' ? university.name : `${university.name} (${STATUS_TEXT[status]})`}
              >
                <span aria-hidden="true">{shortName(university)}</span>
                <span className="visually-hidden">{university.name}</span>
                {status !== 'ok' && <span className="coord-matrix__status">{STATUS_TEXT[status]}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody onKeyDown={onKeyDown}>
          {coverage.rows.map((row, r) => (
            <tr key={row.sigle}>
              <th scope="row" className="coord-matrix__course">
                <span className="coord-matrix__sigle">{row.sigle}</span>
                <span className="coord-matrix__title" title={row.title}>
                  {row.title}
                </span>
              </th>
              {coverage.columns.map(({ university, status }, c) => {
                const cell = coverage.cells[row.sigle]![university.id]!;
                const key = keyAt(r, c);
                const groupStart = groupStarts.has(c) ? 'true' : undefined;
                if (!cell.best) {
                  return (
                    <td key={university.id} className="coord-matrix__cell" data-group-start={groupStart} data-empty={status === 'ok' ? 'aucun' : 'inconnu'}>
                      <span aria-hidden="true">{status === 'ok' ? '—' : 'n.d.'}</span>
                      <span className="visually-hidden">{status === 'ok' ? 'aucun candidat' : STATUS_TEXT[status]}</span>
                    </td>
                  );
                }
                const expanded = selected !== null && cellKey(selected) === key;
                return (
                  <td key={university.id} className="coord-matrix__cell" data-group-start={groupStart}>
                    <button
                      ref={(button) => {
                        if (!button) return;
                        cellButtons.set(key, button);
                        return () => {
                          if (cellButtons.get(key) === button) cellButtons.delete(key);
                        };
                      }}
                      type="button"
                      className="coord-matrix__button"
                      data-r={r}
                      data-c={c}
                      tabIndex={key === tabStop ? 0 : -1}
                      aria-label={cellLabel(row.sigle, shortName(university), cell)}
                      aria-expanded={expanded}
                      aria-controls={detailId}
                      title={`${university.name} · ${count(cell.candidates.length, 'candidat')}`}
                      onFocus={() => setActive(key)}
                      onClick={() => onToggle({ sigle: row.sigle, universityId: university.id })}
                    >
                      <LevelChip cell={cell} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="coord-matrix__course coord-matrix__total-label">
              <span className="coord-matrix__sigle">Cours couverts</span>
              <span className="coord-matrix__title">{`sur ${formatInt(coverage.rows.length)} · ${count(coveredCells, 'case')} en tout`}</span>
            </th>
            {coverage.columns.map(({ university, status }, c) => (
              <td key={university.id} className="coord-matrix__total" data-group-start={groupStarts.has(c) ? 'true' : undefined}>
                {status === 'ok' || summary.byUniversity[university.id]!.coveredSigles > 0 ? (
                  formatInt(summary.byUniversity[university.id]!.coveredSigles)
                ) : (
                  <>
                    <span aria-hidden="true">n.d.</span>
                    <span className="visually-hidden">{STATUS_TEXT[status]}</span>
                  </>
                )}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
