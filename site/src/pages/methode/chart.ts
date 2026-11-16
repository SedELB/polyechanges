import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Level } from '../../../../shared/types';

/*
 * Outils des graphiques de la page : SVG faits main, sans bibliothèque. La mise en page se calcule pour la largeur
 * réelle du graphique (mesurée), en pixels : les textes gardent leur taille à toutes les largeurs.
 */

/** Tailles des textes des graphiques, en pixels. */
export const CHART_TEXT = { label: 14, small: 12 } as const;

/** Largeur supposée tant que le graphique n'est pas mesuré (tests, premier rendu). */
export const DEFAULT_CHART_WIDTH = 720;

/** Largeur d'un caractère, en em : estimation un peu large des polices du système, pour ne jamais chevaucher. */
function charEm(ch: string): number {
  if (/\s/.test(ch)) return 0.3;
  if (/[iljI.,;:'’!|()[\]]/.test(ch)) return 0.32;
  if (/[ftr\-–]/.test(ch)) return 0.4;
  if (/[mwMW%@]/.test(ch)) return 0.88;
  if (/[0-9]/.test(ch)) return 0.6;
  if (/[A-ZÀ-Ý]/.test(ch)) return 0.7;
  return 0.58;
}

/** Largeur estimée d'un texte, en pixels. */
export function textWidth(text: string, size: number, bold = false): number {
  let em = 0;
  for (const ch of text) em += charEm(ch);
  return em * size * (bold ? 1.08 : 1);
}

/** Coupe un texte en lignes d'au plus `maxWidth` pixels, entre les mots (un mot trop long garde sa ligne). */
export function wrapText(text: string, maxWidth: number, size: number, bold = false): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line === '' ? word : `${line} ${word}`;
    if (line !== '' && textWidth(next, size, bold) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Arrondi au centième, pour un SVG lisible. */
export const px = (n: number): number => Math.round(n * 100) / 100;

/** Barre horizontale de `x0` à `x1` : bout arrondi (4 px), départ carré sur la ligne de base. */
export function barPath(x0: number, x1: number, y: number, h: number, r = 4): string {
  const w = x1 - x0;
  if (w <= 0) return '';
  const rr = Math.min(r, w / 2, h / 2);
  const [a, b, c, d, e] = [x0, x1 - rr, x1, y + rr, y + h - rr].map(px);
  return `M${a} ${px(y)}H${b}A${rr} ${rr} 0 0 1 ${c} ${d}V${e}A${rr} ${rr} 0 0 1 ${b} ${px(y + h)}H${a}Z`;
}

/**
 * Largeur intérieure d'un élément, suivie quand elle change (ResizeObserver). Avant la mesure, et sans mise en page
 * (tests), `fallback`.
 */
export function useElementWidth<T extends HTMLElement>(fallback: number = DEFAULT_CHART_WIDTH): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const measured = Math.floor(element.getBoundingClientRect().width);
      if (measured > 0) setWidth(measured);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/** Texte placé dans un graphique. */
export interface PlacedText {
  text: string;
  x: number;
  /** Ligne de base. */
  y: number;
  anchor: 'start' | 'middle' | 'end';
  size: number;
  bold?: boolean;
  /** `soft` : encre secondaire. */
  tone?: 'ink' | 'soft';
  /** Chiffres d'égale largeur (colonnes de valeurs). */
  tabular?: boolean;
}

/** Couleur d'une barre : marque (mise en avant), gris discret, ou couleur d'un niveau. */
export type BarTone = 'brand' | 'muted' | Level;

export interface BarDatum {
  key: string;
  label: string;
  /** Précision du libellé : sous lui sur grand écran, à sa suite (ou dessous) sur petit écran. */
  note?: string;
  value: number;
  /** Valeur écrite au bout de la ligne. */
  figure: string;
  tone: BarTone;
  /** Ligne mise en avant : libellé et valeur en gras. */
  strong?: boolean;
}

/** Ligne verticale de référence, nommée par une étiquette au-dessus du tracé. */
export interface ReferenceLine {
  key: string;
  value: number;
  label: string;
  variant: 'dashed' | 'solid';
}

export interface BarSpec {
  rows: readonly BarDatum[];
  /** Valeur du bout de l'axe (l'axe part de 0). */
  max: number;
  /** Graduations, avec leurs lignes de repère ; sans graduation, seule la ligne de base est tracée. */
  ticks?: readonly number[];
  tickLabel?: (value: number) => string;
  references?: readonly ReferenceLine[];
}

export interface BarRowLayout {
  datum: BarDatum;
  bar: { x0: number; x1: number; y: number; h: number };
  label: PlacedText;
  note: PlacedText | null;
  figure: PlacedText;
}

export interface BarLayout {
  width: number;
  height: number;
  /** Petit écran : libellé au-dessus de sa barre. */
  narrow: boolean;
  plot: { x0: number; x1: number; top: number; bottom: number };
  rows: BarRowLayout[];
  ticks: { x: number; label: PlacedText }[];
  references: { ref: ReferenceLine; x: number; y0: number; label: PlacedText }[];
}

const BAR = 16;
const NARROW_BELOW = 520;
const LABEL_GAP = 16;
const FIGURE_GAP = 12;
const REF_ROW = 18;
const LABEL_SHARE = 0.36;

/** Mise en page d'un graphique en barres horizontales, toutes issues d'une même ligne de base. */
export function layoutBars(width: number, spec: BarSpec): BarLayout {
  const { rows, max } = spec;
  const refs = [...(spec.references ?? [])].sort((a, b) => b.value - a.value);
  const L = CHART_TEXT.label;
  const S = CHART_TEXT.small;
  const labelWidths = rows.map((r) => Math.max(textWidth(r.label, L, r.strong), r.note ? textWidth(r.note, S) : 0));
  const labelCol = Math.max(0, ...labelWidths);
  const figureCol = Math.max(0, ...rows.map((r) => textWidth(r.figure, L, r.strong)));
  const narrow = width < NARROW_BELOW || labelCol > width * LABEL_SHARE;
  const top = refs.length > 0 ? refs.length * REF_ROW + 10 : 4;

  const x0 = narrow ? 0 : labelCol + LABEL_GAP;
  const x1 = narrow ? width - 1 : width - figureCol - FIGURE_GAP;
  const scale = (v: number) => x0 + (Math.max(0, Math.min(v, max)) / max) * (x1 - x0);
  const barEnd = (v: number) => (v > 0 ? Math.max(scale(v), x0 + 2) : x0);

  const placed: BarRowLayout[] = [];
  let cursor = top;
  if (narrow) {
    for (const datum of rows) {
      const labelW = textWidth(datum.label, L, datum.strong);
      const noteW = datum.note ? textWidth(datum.note, S) : 0;
      const figureW = textWidth(datum.figure, L, datum.strong);
      const inline = datum.note !== undefined && labelW + 8 + noteW + FIGURE_GAP + figureW <= width;
      const lines = datum.note !== undefined && !inline ? 2 : 1;
      const labelY = cursor + 14;
      const barY = cursor + (lines === 2 ? 34 : 18) + 6;
      placed.push({
        datum,
        bar: { x0, x1: barEnd(datum.value), y: barY, h: BAR },
        label: { text: datum.label, x: 0, y: labelY, anchor: 'start', size: L, bold: datum.strong },
        note:
          datum.note === undefined
            ? null
            : inline
              ? { text: datum.note, x: labelW + 8, y: labelY, anchor: 'start', size: S, tone: 'soft' }
              : { text: datum.note, x: 0, y: labelY + 17, anchor: 'start', size: S, tone: 'soft' },
        figure: { text: datum.figure, x: width, y: labelY, anchor: 'end', size: L, bold: datum.strong, tabular: true },
      });
      cursor = barY + BAR + 14;
    }
    cursor -= 10;
  } else {
    const rowH = rows.some((r) => r.note) ? 44 : 32;
    for (const datum of rows) {
      const cy = cursor + rowH / 2;
      placed.push({
        datum,
        bar: { x0, x1: barEnd(datum.value), y: cy - BAR / 2, h: BAR },
        label: { text: datum.label, x: 0, y: datum.note ? cy - 3 : cy + 5, anchor: 'start', size: L, bold: datum.strong },
        note: datum.note ? { text: datum.note, x: 0, y: cy + 13, anchor: 'start', size: S, tone: 'soft' } : null,
        figure: { text: datum.figure, x: width, y: cy + 5, anchor: 'end', size: L, bold: datum.strong, tabular: true },
      });
      cursor += rowH;
    }
  }
  const bottom = cursor;

  const ticks = (spec.ticks ?? []).map((value) => {
    const x = scale(value);
    const text = spec.tickLabel ? spec.tickLabel(value) : String(value);
    const half = textWidth(text, S) / 2;
    const anchor: PlacedText['anchor'] = x - half < 0 ? 'start' : x + half > width ? 'end' : 'middle';
    return { x, label: { text, x: anchor === 'start' ? 0 : anchor === 'end' ? width : x, y: bottom + 16, anchor, size: S, tone: 'soft' as const, tabular: true } };
  });

  const references = refs.map((ref, i) => {
    const x = scale(ref.value);
    const y = (i + 1) * REF_ROW;
    const w = textWidth(ref.label, S, true);
    let anchor: PlacedText['anchor'] = 'end';
    let tx = x - 6;
    if (tx - w < 0) {
      anchor = 'start';
      tx = x + 6 + w <= width ? x + 6 : 0;
    }
    return { ref, x, y0: y - 12, label: { text: ref.label, x: tx, y, anchor, size: S, bold: true } };
  });

  return {
    width,
    height: Math.ceil(ticks.length > 0 ? bottom + 22 : bottom + 4),
    narrow,
    plot: { x0, x1, top: top - 4, bottom },
    rows: placed,
    ticks,
    references,
  };
}
