import type { Step } from '../../state';

/** Étapes de l’outil, dans l’ordre du parcours. */
export const STEPS: readonly Step[] = ['pays', 'cours', 'resultats', 'choix'];

/** Nom de chaque étape, tel que l’affichent les étapes en tête de l’outil. */
export const STEP_LABELS: Record<Step, string> = {
  pays: 'Destination',
  cours: 'Cours',
  resultats: 'Universités',
  choix: 'Mes choix',
};

export const isStep = (value: string): value is Step => Object.hasOwn(STEP_LABELS, value);
