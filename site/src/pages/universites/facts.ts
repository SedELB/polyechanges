import type { University } from '../../../../shared/types';
import { UNIVERSITY_FACT_ROWS, type DisplayedFact, type UniversityStats } from '../../logic/universities/stats';
import { capitalize, formatCount } from './format';

/** Valeur mise en forme d’un fait, comme sur la fiche ; null s’il n’est pas publié. */
function factValue(university: University, fact: DisplayedFact): string | null {
  return UNIVERSITY_FACT_ROWS.find((row) => row.fact === fact)?.format(university) ?? null;
}

/** Système de crédits (« Crédits locaux », « ECTS ») et valeur d’un crédit, null si elle n’est pas publiée. */
export function creditParts(university: University): { system: string; hours: string | null } {
  return {
    system: capitalize(factValue(university, 'creditSystem') ?? ''),
    hours: factValue(university, 'contactHoursPerCredit'),
  };
}

/** Système de crédits, avec la valeur d’un crédit quand elle est publiée : « Crédits locaux · 16 h de contact par crédit ». */
export function creditSummary(university: University): string {
  const { system, hours } = creditParts(university);
  return hours === null ? system : `${system} · ${hours}`;
}

/** Langue des cours répertoriés : « en anglais », « langue non précisée » ou « dont 100 en anglais ». */
export function languageNote(stats: Pick<UniversityStats, 'courses' | 'english'>): string {
  if (stats.english === stats.courses) return 'en anglais';
  if (stats.english === 0) return 'langue non précisée';
  return `dont ${formatCount(stats.english)} en anglais`;
}
