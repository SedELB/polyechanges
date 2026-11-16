/** Formats de nombre de la page : virgule décimale, espace insécable avant « % » et entre les milliers. */

/** Espace insécable (U+00A0). */
export const NBSP = String.fromCharCode(0xa0);

const INTEGER = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

/** « 67 140 » : entier, milliers séparés par une espace insécable. */
export const integer = (n: number): string => INTEGER.format(n).replace(/\s/g, NBSP);

/** « 0,817 » : nombre à `digits` décimales exactement. */
export const decimal = (x: number, digits: number): string => x.toFixed(digits).replace('.', ',');

/** « 24,1 % » : part (0 à 1) en pourcentage, à `digits` décimales au plus (« 60 % », pas « 60,0 % »). */
export function percent(share: number, digits = 1): string {
  const factor = 10 ** digits;
  const rounded = Math.round(share * 100 * factor) / factor;
  return `${String(rounded).replace('.', ',')}${NBSP}%`;
}

/** « 1,5 » : nombre au dixième, sans décimale inutile. */
export const tenth = (x: number): string => String(Math.round(x * 10) / 10).replace('.', ',');

/** « 1 cours », « 2 cours » ; « 1 correspondance », « 2 correspondances » : nombre et nom accordé. */
export const count = (n: number, singular: string, plural = `${singular}s`): string => `${integer(n)}${NBSP}${n >= 2 ? plural : singular}`;
