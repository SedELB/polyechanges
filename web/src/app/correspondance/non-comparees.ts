import type { ComparaisonCoursHote, CoursHote } from '@shared/mvp';

type Raison = Exclude<ComparaisonCoursHote, 'comparee'>;

/** Les raisons de non-comparaison, dans l'ordre d'affichage, avec leurs libellés (décisions du 15 déc. 2026). */
const RAISONS: { raison: Raison; libelle: string; court: string }[] = [
  {
    raison: 'description-coreen-seulement',
    libelle: 'Description en coréen seulement : non comparée',
    court: 'description en coréen seulement',
  },
  {
    raison: 'description-chinois-seulement',
    libelle: 'Description en chinois seulement : non comparée',
    court: 'description en chinois seulement',
  },
  {
    raison: 'description-francais-seulement',
    libelle: 'Description en français seulement : non comparée',
    court: 'description en français seulement',
  },
  {
    raison: 'description-autre-langue',
    libelle: 'Description dans une autre langue : non comparée',
    court: 'description dans une autre langue',
  },
  { raison: 'description-absente', libelle: 'Description non disponible', court: 'description non disponible' },
  {
    raison: 'cycles-superieurs-fermes',
    libelle: 'Cycles supérieurs fermés aux étudiants de bac',
    court: 'cycles supérieurs fermés aux étudiants de bac',
  },
];

export interface GroupeNonCompare {
  raison: Raison;
  libelle: string;
  cours: CoursHote[];
}

export interface NonComparees {
  /** Une ligne, ex. « 41 cours de POSTECH non comparés : description en coréen seulement ». */
  resume: string;
  groupes: GroupeNonCompare[];
}

/** Les cours de l'université qui n'ont pas été comparés, regroupés par raison ; `null` s'il n'y en a aucun. */
export function nonComparees(cours: readonly CoursHote[], universite: string): NonComparees | null {
  const groupes = RAISONS.map(({ raison, libelle, court }) => ({
    raison,
    libelle,
    court,
    cours: cours.filter((c) => c.comparaison === raison),
  })).filter((g) => g.cours.length > 0);
  const total = groupes.reduce((n, g) => n + g.cours.length, 0);
  if (total === 0) return null;
  const raisons =
    groupes.length === 1 ? groupes[0].court : groupes.map((g) => `${g.court} (${g.cours.length})`).join(', ');
  return {
    resume: `${total} cours de ${universite} ${total === 1 ? 'non comparé' : 'non comparés'} : ${raisons}`,
    groupes: groupes.map(({ raison, libelle, cours: c }) => ({ raison, libelle, cours: c })),
  };
}
