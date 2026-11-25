import type { HostTerm, PolyTerm, TermDates, University, UniversityFact } from '../../../../shared/types';
import { formatDay } from '../../logic/format';
import { termSpan } from '../../logic/universities/stats';
import { departureYear, outdatedYears } from '../../logic/termDates';
import { capitalize, formatPeriod } from '../universites/format';

/** Une date d’un trimestre d’accueil : sa clé, son libellé sur la fiche. */
export const TERM_DATE_ROWS: readonly { key: keyof TermDates; label: string }[] = [
  { key: 'start', label: 'Début' },
  { key: 'end', label: 'Fin du trimestre' },
  { key: 'examsEnd', label: 'Fin des examens' },
];

/** Les deux trimestres d’accueil et le trimestre de départ de Poly qui leur correspond. */
export const HOST_TERMS: readonly { host: HostTerm; poly: PolyTerm; title: string; departure: string }[] = [
  { host: 'fall', poly: 'automne', title: 'Automne', departure: 'à l’automne' },
  { host: 'spring', poly: 'hiver', title: 'Printemps', departure: 'à l’hiver' },
];

/** Fait d’une date de trimestre, pour retrouver sa source. */
export const termFact = (host: HostTerm, key: keyof TermDates): UniversityFact => `terms.${host}.${key}`;

/** Dates publiées d’un trimestre : une date vide ou blanche compte comme non publiée ; null si aucune ne l’est. */
export function publishedDates(dates: TermDates | null): TermDates | null {
  if (!dates) return null;
  const clean = (value: string | null): string | null => (value === null || value.trim() === '' ? null : value.trim());
  const published = { start: clean(dates.start), end: clean(dates.end), examsEnd: clean(dates.examsEnd) };
  return published.start === null && published.end === null && published.examsEnd === null ? null : published;
}

/** Étendue d’un trimestre en une phrase : « Du 7 septembre au 25 décembre 2026 », ou la seule borne publiée. */
export function periodText(dates: TermDates | null): string | null {
  const { start, end } = termSpan(dates);
  if (start !== null && end !== null) return capitalize(formatPeriod(start, end));
  if (start !== null) return `À partir du ${formatDay(start)}`;
  if (end !== null) return `Jusqu’au ${formatDay(end)}`;
  return null;
}

/**
 * Mise en garde quand les dates publiées datent d’une année antérieure au prochain départ de Poly pour ce trimestre
 * (même règle que l’outil) : « Dates de l’année universitaire 2026-2027 : à confirmer pour un départ à l’automne 2027. »
 */
export function outdatedWarning(university: University, host: HostTerm, today: Date): string | null {
  const term = HOST_TERMS.find((t) => t.host === host)!;
  const dates = publishedDates(university.terms[host]);
  if (!dates) return null;
  const year = departureYear(term.poly, today);
  const years = outdatedYears(dates, term.poly, year);
  return years === null ? null : `Dates de l’année universitaire ${years} : à confirmer pour un départ ${term.departure} ${year}.`;
}
