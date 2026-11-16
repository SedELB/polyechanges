import type { Level } from '../../../../shared/types';
import { ChartText } from './BarChart';
import { barPath, CHART_TEXT, px, textWidth, useElementWidth, wrapText, type PlacedText } from './chart';
import { LEVELS, type LevelTally } from './figures';
import { integer } from './format';

export interface UniversityChartRow {
  key: string;
  name: string;
  levels: LevelTally;
  total: number;
}

interface CellLayout {
  level: Level;
  bar: { x0: number; x1: number; y: number; h: number } | null;
  figure: PlacedText;
}

interface RowLayout {
  row: UniversityChartRow;
  name: PlacedText[];
  total: PlacedText;
  cells: CellLayout[];
  /** Filet sous la ligne ; nul pour la dernière. */
  rule: number | null;
}

export interface UniversityChartLayout {
  width: number;
  height: number;
  narrow: boolean;
  headers: { level: Level; dot: { cx: number; cy: number }; label: PlacedText }[];
  totalHeader: PlacedText;
  headerRule: number;
  rows: RowLayout[];
}

const NARROW_BELOW = 640;
const BAR_H = 12;
const LINE = 18;
const FIGURE = 13;

/**
 * Petits multiples : une ligne par université, une colonne par niveau, toutes à la même échelle. Les barres de niveaux
 * différents ne se touchent jamais, et chaque colonne porte le nom de son niveau : la couleur n'est qu'un rappel.
 */
export function layoutUniversityChart(width: number, rows: readonly UniversityChartRow[], labels: Record<Level, string>): UniversityChartLayout {
  const L = CHART_TEXT.label;
  const S = CHART_TEXT.small;
  const narrow = width < NARROW_BELOW;
  const max = Math.max(1, ...rows.flatMap((r) => LEVELS.map((l) => r.levels[l])));
  const figureW = Math.max(textWidth('0', FIGURE), ...rows.flatMap((r) => LEVELS.map((l) => textWidth(integer(r.levels[l]), FIGURE))));
  const totalW = Math.max(textWidth('Total', S, true), ...rows.map((r) => textWidth(integer(r.total), L, true)));
  const colGap = narrow ? 12 : 20;
  const nameW = narrow ? width - totalW - 12 : Math.min(300, Math.max(150, width * 0.3));
  const colsX0 = narrow ? 0 : nameW + 20;
  const colsX1 = narrow ? width : width - totalW - 20;
  const colW = (colsX1 - colsX0 - 2 * colGap) / 3;
  const barMax = Math.max(8, colW - figureW - 8);
  const colX = (i: number) => colsX0 + i * (colW + colGap);

  const headerY = 16;
  const headers = LEVELS.map((level, i) => ({
    level,
    dot: { cx: colX(i) + 4, cy: headerY - 4 },
    label: { text: labels[level], x: colX(i) + 13, y: headerY, anchor: 'start' as const, size: S, bold: true, tone: 'soft' as const },
  }));
  const totalHeader: PlacedText = { text: 'Total', x: width, y: headerY, anchor: 'end', size: S, bold: true, tone: 'soft' };
  const headerRule = headerY + 9;

  let cursor = headerRule;
  const placed = rows.map((row, index): RowLayout => {
    const lines = wrapText(row.name, nameW, L);
    let firstBaseline: number;
    let barY: number;
    let rowH: number;
    if (narrow) {
      firstBaseline = cursor + 10 + 13;
      barY = cursor + 10 + lines.length * LINE + 6;
      rowH = barY - cursor + BAR_H + 12;
    } else {
      const textH = lines.length * LINE;
      rowH = Math.max(textH, BAR_H) + 18;
      const cy = cursor + rowH / 2;
      firstBaseline = cy - textH / 2 + 13;
      barY = cy - BAR_H / 2;
    }
    const cy = barY + BAR_H / 2;
    const cells = LEVELS.map((level, i): CellLayout => {
      const value = row.levels[level];
      const len = value > 0 ? Math.max(2, (value / max) * barMax) : 0;
      const x0 = colX(i);
      return {
        level,
        bar: len > 0 ? { x0, x1: x0 + len, y: barY, h: BAR_H } : null,
        figure: {
          text: integer(value),
          x: x0 + len + (len > 0 ? 6 : 0),
          y: cy + 4.5,
          anchor: 'start',
          size: FIGURE,
          tone: value === 0 ? 'soft' : 'ink',
          tabular: true,
        },
      };
    });
    const layout: RowLayout = {
      row,
      name: lines.map((text, i) => ({ text, x: 0, y: firstBaseline + i * LINE, anchor: 'start', size: L })),
      total: { text: integer(row.total), x: width, y: narrow ? firstBaseline : cy + 5, anchor: 'end', size: L, bold: true, tabular: true },
      cells,
      rule: index < rows.length - 1 ? cursor + rowH : null,
    };
    cursor += rowH;
    return layout;
  });

  return { width, height: Math.ceil(cursor + 2), narrow, headers, totalHeader, headerRule, rows: placed };
}

export interface UniversityChartProps {
  /** Nom accessible de l'image : ce que montre le graphique. */
  summary: string;
  rows: readonly UniversityChartRow[];
  /** Libellés des colonnes. */
  labels: Record<Level, string>;
}

/** Correspondances par université et par niveau, en petits multiples (SVG fait main, image résumée). */
export function UniversityChart({ summary, rows, labels }: UniversityChartProps) {
  const [frame, width] = useElementWidth<HTMLDivElement>();
  const layout = layoutUniversityChart(width, rows, labels);
  return (
    <div ref={frame} className="methode-chart">
      <svg
        role="img"
        aria-label={summary}
        className="methode-chart__svg"
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        data-layout={layout.narrow ? 'narrow' : 'wide'}
      >
        {layout.headers.map((h) => (
          <g key={h.level}>
            <circle className="methode-chart__dot" data-tone={h.level} cx={px(h.dot.cx)} cy={px(h.dot.cy)} r={4} />
            <ChartText t={h.label} />
          </g>
        ))}
        <ChartText t={layout.totalHeader} />
        <line className="methode-chart__rule" data-strong="true" x1={0} x2={layout.width} y1={px(layout.headerRule)} y2={px(layout.headerRule)} />
        {layout.rows.map((r) => (
          <g key={r.row.key} data-key={r.row.key}>
            {r.rule !== null && <line className="methode-chart__rule" x1={0} x2={layout.width} y1={px(r.rule)} y2={px(r.rule)} />}
            {r.cells.map((c) =>
              c.bar ? <path key={c.level} className="methode-chart__bar" data-tone={c.level} d={barPath(c.bar.x0, c.bar.x1, c.bar.y, c.bar.h, 3)} /> : null,
            )}
            {r.name.map((t) => (
              <ChartText key={`${t.y}`} t={t} />
            ))}
            {r.cells.map((c) => (
              <ChartText key={`figure-${c.level}`} t={c.figure} />
            ))}
            <ChartText t={r.total} />
          </g>
        ))}
      </svg>
    </div>
  );
}
