import type { Level, Workload } from '../../../../shared/types';
import type { CycleFilter, TermFilter } from '../../logic/coordination/selection';

const integer = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

/** Nombre entier à la française : « 1 492 ». */
export const formatInt = (n: number): string => integer.format(n);

/** « 0 candidat », « 1 candidat », « 3 candidats » : pluriel à partir de 2, comme en français. */
export function count(n: number, singular: string, plural = `${singular}s`): string {
  return `${formatInt(n)} ${n >= 2 ? plural : singular}`;
}

/** Pourcentage arrondi à l’unité : « 80 % » (espace insécable). */
export const formatPercent = (share: number): string => `${Math.round(share * 100)} %`;

/** Première lettre en majuscule. */
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const TERM_OPTIONS: readonly { value: TermFilter; label: string }[] = [
  { value: 'automne', label: 'Automne' },
  { value: 'hiver', label: 'Hiver' },
  { value: 'tous', label: 'Tous' },
];

export const CYCLE_OPTIONS: readonly { value: CycleFilter; label: string }[] = [
  { value: 'tous', label: 'Tous' },
  { value: 'undergrad', label: '1er cycle' },
  { value: 'grad', label: 'Cycles supérieurs' },
];

/** Réglage de trimestre dans une phrase : « départ à l’automne ». */
export const TERM_PHRASE: Record<TermFilter, string> = {
  automne: 'départ à l’automne',
  hiver: 'départ à l’hiver',
  tous: 'tous les trimestres',
};

/** Réglage de cycle dans une phrase : « cycles supérieurs ». */
export const CYCLE_PHRASE: Record<CycleFilter, string> = {
  tous: 'tous les cycles',
  undergrad: '1er cycle',
  grad: 'cycles supérieurs',
};

/** « Départ à l’automne, tous les cycles ». */
export const viewPhrase = (term: TermFilter, cycle: CycleFilter): string => capitalize(`${TERM_PHRASE[term]}, ${CYCLE_PHRASE[cycle]}`);

/** Lettre de la pastille d’une case : É, M ou F. */
export const LEVEL_LETTER: Record<Level, string> = { elevee: 'É', moyenne: 'M', faible: 'F' };

/** « 2 élevées », « 1 moyenne ». */
export const LEVEL_COUNT = (level: Level, n: number): string =>
  count(n, { elevee: 'élevée', moyenne: 'moyenne', faible: 'faible' }[level]);

export const LEVELS: readonly Level[] = ['elevee', 'moyenne', 'faible'];

export const WORKLOADS: readonly Workload[] = ['conforme', 'trop_legere', 'trop_lourde', 'inconnue'];
