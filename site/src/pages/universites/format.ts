import { formatDay } from '../../logic/format';

const NUMBER = new Intl.NumberFormat('fr-CA');

/** Nombre entier à la française, avec l’espace des milliers : « 1 492 ». */
export const formatCount = (n: number): string => NUMBER.format(n);

/** Nombre suivi du nom accordé (singulier sous 2) : « 1 université », « 0 cours lu », « 15 universités ». */
export const countOf = (n: number, singular: string, plural: string): string => `${formatCount(n)} ${Math.abs(n) >= 2 ? plural : singular}`;

/** Première lettre en capitale : « crédits locaux » devient « Crédits locaux ». */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Première lettre en minuscule, pour un libellé repris dans une phrase : « Site web » devient « site web ». */
export const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** Espace insécable : un nombre et son unité ne se séparent pas en fin de ligne. */
export const NBSP = String.fromCharCode(0xa0);

/** Contenu couvert d’une paire, en pour cent arrondi, une espace insécable avant le signe : « 67 % ». */
export const formatPercent = (score: number): string => `${Math.round(score * 100)}${NBSP}%`;

/** Adresse lisible d’un lien : sans « https:// », sans « www. » ni barre finale. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

/**
 * Période entre deux jours (dates ISO ou horodatages) : « le 10 novembre 2026 » quand les deux tombent le même jour,
 * sinon « du 10 au 13 novembre 2026 » (l’année n’est écrite qu’une fois si elle est commune).
 */
export function formatPeriod(first: string, last: string): string {
  const a = formatDay(first);
  const b = formatDay(last);
  if (a === b) return `le ${a}`;
  const yearOf = (day: string) => / (\d{4})$/.exec(day)?.[1];
  const sameYear = yearOf(a) !== undefined && yearOf(a) === yearOf(b);
  return `du ${sameYear ? a.replace(/ \d{4}$/, '') : a} au ${b}`;
}
