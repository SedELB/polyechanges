/** Sections de la page, dans l'ordre : identifiant (ancre), titre (h2) et libellé court du sommaire. */
export interface PageSection {
  id: string;
  title: string;
  short: string;
}

export const SECTIONS = {
  bref: { id: 'en-bref', title: 'En bref', short: 'En bref' },
  donnees: { id: 'donnees', title: 'D’où viennent les données', short: 'Sources des données' },
  niveaux: { id: 'niveaux', title: 'Comment un niveau est calculé', short: 'Calcul d’un niveau' },
  calibration: { id: 'calibration', title: 'Calibration à l’aveugle', short: 'Calibration' },
  gel: { id: 'gel', title: 'Gel du critère', short: 'Gel du critère' },
  aujourdhui: { id: 'aujourdhui', title: 'Les correspondances aujourd’hui', short: 'Correspondances' },
  limites: { id: 'limites', title: 'Limites connues', short: 'Limites' },
} as const satisfies Record<string, PageSection>;

export const SECTION_ORDER: readonly PageSection[] = [
  SECTIONS.bref,
  SECTIONS.donnees,
  SECTIONS.niveaux,
  SECTIONS.calibration,
  SECTIONS.gel,
  SECTIONS.aujourdhui,
  SECTIONS.limites,
];

/** Chemin d'une section : « /methode?section=calibration » (adresse partageable ; le site garde la page). */
export const sectionPath = (id: string): string => `/methode?section=${encodeURIComponent(id)}`;

/** Section connue, ou nulle. */
export const knownSection = (id: string | null): PageSection | null => SECTION_ORDER.find((s) => s.id === id) ?? null;

/**
 * Fait défiler jusqu'à la section (l'en-tête collant est compté par `scroll-padding-top`) ; avec `focus`, place le
 * focus sur son titre, pour que le clavier et les lecteurs d'écran repartent de là.
 */
export function goToSection(id: string, focus: boolean): void {
  const section = document.getElementById(id);
  if (!section) return;
  if (typeof section.scrollIntoView === 'function') section.scrollIntoView({ block: 'start' });
  if (!focus) return;
  const heading = document.getElementById(`${id}-titre`);
  if (!heading) return;
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}
