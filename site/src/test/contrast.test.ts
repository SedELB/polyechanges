import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Contrastes WCAG 2 (luminance relative) des jetons de couleur de styles.css, thèmes clair et sombre :
 * 4,5:1 pour le texte, 3:1 pour les éléments graphiques (contour de focus, contour des champs, carte, logo).
 */

// Lu sur le disque : sous Vitest, un import de CSS (même « ?raw ») donne une chaîne vide.
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'), 'utf8');

/** Contenu du bloc `{ … }` qui suit `start` (accolades équilibrées). */
function blockAt(source: string, start: number): string {
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error('bloc non fermé');
}

function tokensOf(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[name!] = value!.trim();
  return out;
}

const light = tokensOf(blockAt(css, css.indexOf(':root {')));
const darkMedia = css.indexOf('@media (prefers-color-scheme: dark)');
const dark = { ...light, ...tokensOf(blockAt(css, css.indexOf(':root {', darkMedia))) };

/** Couleur d’un jeton, en suivant les renvois `var(--autre)`. */
function color(theme: Record<string, string>, name: string): string {
  const value = theme[name];
  if (value === undefined) throw new Error(`jeton inconnu : --${name}`);
  const ref = /^var\(--([\w-]+)\)$/.exec(value);
  if (ref) return color(theme, ref[1]!);
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`--${name} n’est pas une couleur #rrggbb : ${value}`);
  return value;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Texte et fond sur lequel il est posé. */
const TEXT: [string, string][] = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink', 'surface-2'],
  ['ink', 'brand-soft'],
  ['ink', 'level-high-soft'],
  ['ink', 'level-mid-soft'],
  ['ink', 'level-low-soft'],
  ['ink-soft', 'bg'],
  ['ink-soft', 'surface'],
  ['ink-soft', 'surface-2'],
  ['ink-soft', 'brand-soft'],
  ['ink-soft', 'level-mid-soft'],
  ['brand', 'bg'],
  ['brand', 'surface'],
  ['brand', 'surface-2'],
  ['brand', 'brand-soft'],
  ['brand-strong', 'surface'],
  ['brand-strong', 'brand-soft'],
  ['on-brand', 'brand'],
  ['on-brand', 'brand-strong'],
  ['level-high', 'surface'],
  ['level-high', 'surface-2'],
  ['level-high', 'level-high-soft'],
  ['level-mid', 'surface'],
  ['level-mid', 'surface-2'],
  ['level-mid', 'level-mid-soft'],
  ['level-low', 'surface'],
  ['level-low', 'surface-2'],
  ['level-low', 'level-low-soft'],
];

/** Élément graphique et fond qui l’entoure. */
const GRAPHICS: [string, string][] = [
  ['focus', 'bg'],
  ['focus', 'surface'],
  ['focus', 'surface-2'],
  ['line-input', 'surface'],
  ['line-input', 'bg'],
  ['accent', 'surface'],
  ['accent', 'surface-2'],
  ['map-covered', 'map-sea'],
  ['map-covered', 'map-land'],
  ['map-covered-active', 'map-sea'],
  ['map-dot', 'map-covered'],
  ['map-dot', 'map-covered-active'],
];

function failures(theme: Record<string, string>, pairs: [string, string][], min: number): string[] {
  return pairs
    .map(([fg, bg]) => ({ fg, bg, ratio: contrast(color(theme, fg), color(theme, bg)) }))
    .filter((p) => p.ratio < min)
    .map((p) => `--${p.fg} sur --${p.bg} : ${p.ratio.toFixed(2)}:1`);
}

describe.each([
  ['clair', light],
  ['sombre', dark],
])('contrastes du thème %s', (_name, theme) => {
  it('texte : 4,5:1 au moins', () => {
    expect(failures(theme, TEXT, 4.5)).toEqual([]);
  });

  it('éléments graphiques : 3:1 au moins', () => {
    expect(failures(theme, GRAPHICS, 3)).toEqual([]);
  });
});

describe('lecture des jetons', () => {
  it('trouve les deux thèmes et le calcul suit la formule WCAG', () => {
    expect(light.bg).toBe('#faf6ef');
    expect(dark.bg).toBe('#1b1613');
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#1d4ed8', '#ffffff')).toBeCloseTo(6.7, 1);
  });
});
