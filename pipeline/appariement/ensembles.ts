/**
 * Deux cours d'une même université qui, ensemble, écrivent assez de notions d'un cours de Poly quand aucun ne suffit seul
 * (« Introduction to databases » et « Enterprise software package » pour IND8211). Aucun juge n'a lu ces ensembles : ce sont
 * des pistes à faire lire, jamais des équivalences.
 */

export interface CoursPossible {
  /** Rang du cours d'accueil. */
  h: number;
  /** Les notions écrites dans son texte. */
  notions: ReadonlySet<number>;
}

export interface Ensemble {
  cours: [number, number];
  notions: number[];
}

/** Chaque cours doit apporter au moins deux notions que l'autre n'a pas : sinon, un seul des deux fait presque tout. */
const APPORT = 2;

/**
 * Le meilleur ensemble de deux cours, ou `null`. `minimum` : le nombre de notions à atteindre à deux, et qu'aucun n'atteint
 * seul. À égalité, les premiers cours de la liste l'emportent : la donner du plus au moins ressemblant.
 */
export function meilleurEnsemble(cours: readonly CoursPossible[], minimum: number): Ensemble | null {
  if (cours.some((c) => c.notions.size >= minimum)) return null;
  let meilleur: Ensemble | null = null;
  cours.forEach((a, i) => {
    for (const b of cours.slice(i + 1)) {
      const union = new Set([...a.notions, ...b.notions]);
      if (union.size < minimum || union.size - a.notions.size < APPORT || union.size - b.notions.size < APPORT) continue;
      if (union.size > (meilleur?.notions.length ?? 0)) meilleur = { cours: [a.h, b.h], notions: [...union].sort((x, y) => x - y) };
    }
  });
  return meilleur;
}
