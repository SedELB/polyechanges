import { layoutBars, px, barPath, useElementWidth, type BarSpec, type PlacedText } from './chart';

/** Texte d'un graphique : encre du texte, jamais la couleur des barres ; un liseré de la surface le détache des lignes. */
export function ChartText({ t, className }: { t: PlacedText; className?: string }) {
  return (
    <text
      className={className ? `methode-chart__text ${className}` : 'methode-chart__text'}
      x={px(t.x)}
      y={px(t.y)}
      textAnchor={t.anchor}
      fontSize={t.size}
      data-tone={t.tone === 'soft' ? 'soft' : undefined}
      data-bold={t.bold ? 'true' : undefined}
      data-tabular={t.tabular ? 'true' : undefined}
    >
      {t.text}
    </text>
  );
}

export interface BarChartProps {
  /** Ce que montre le graphique, en une ou deux phrases : nom accessible de l'image. */
  summary: string;
  spec: BarSpec;
}

/**
 * Graphique en barres horizontales, en SVG fait main : un libellé, une barre et une valeur par ligne, des lignes de
 * référence nommées. Une image pour les lecteurs d'écran (`role="img"`, résumé) ; les données détaillées sont dans le
 * tableau qui l'accompagne.
 */
export function BarChart({ summary, spec }: BarChartProps) {
  const [frame, width] = useElementWidth<HTMLDivElement>();
  const layout = layoutBars(width, spec);
  const { plot } = layout;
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
        {layout.ticks.map((tick) => (
          <line key={`grid-${tick.label.text}`} className="methode-chart__grid" x1={px(tick.x)} x2={px(tick.x)} y1={px(plot.top)} y2={px(plot.bottom)} />
        ))}
        {layout.ticks.length === 0 && <line className="methode-chart__grid" x1={px(plot.x0)} x2={px(plot.x0)} y1={px(plot.top)} y2={px(plot.bottom)} />}
        {layout.rows.map((row) => (
          <path
            key={row.datum.key}
            className="methode-chart__bar"
            data-tone={row.datum.tone}
            data-key={row.datum.key}
            d={barPath(row.bar.x0, row.bar.x1, row.bar.y, row.bar.h)}
          />
        ))}
        {layout.references.map((r) => (
          <line
            key={r.ref.key}
            className="methode-chart__reference"
            data-variant={r.ref.variant}
            data-key={r.ref.key}
            x1={px(r.x)}
            x2={px(r.x)}
            y1={px(r.y0)}
            y2={px(plot.bottom)}
          />
        ))}
        {layout.rows.map((row) => (
          <g key={`text-${row.datum.key}`}>
            <ChartText t={row.label} />
            {row.note && <ChartText t={row.note} />}
            <ChartText t={row.figure} />
          </g>
        ))}
        {layout.ticks.map((tick) => (
          <ChartText key={`tick-${tick.label.text}`} t={tick.label} />
        ))}
        {layout.references.map((r) => (
          <ChartText key={`label-${r.ref.key}`} t={r.label} />
        ))}
      </svg>
    </div>
  );
}
