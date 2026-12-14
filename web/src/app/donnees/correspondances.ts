import { type Correspondance, SEUIL_CORRESPONDANCE } from '@shared/mvp';

/** Les correspondances de cours de Poly choisis, séparées au seuil du cahier (ordre du fichier conservé). */
export interface CorrespondancesSeparees {
  /** Au-dessus de 50 % : affichées. */
  auDessus: Correspondance[];
  /** À 50 % ou moins : affichées à part. */
  aPart: Correspondance[];
}

/** Les correspondances des cours de Poly `sigles` (« À faire en échange »). */
export function separerCorrespondances(correspondances: readonly Correspondance[], sigles: readonly string[]): CorrespondancesSeparees {
  const choisis = new Set(sigles);
  const retenues = correspondances.filter((c) => choisis.has(c.sigle));
  return {
    auDessus: retenues.filter((c) => c.pourcentage > SEUIL_CORRESPONDANCE),
    aPart: retenues.filter((c) => c.pourcentage <= SEUIL_CORRESPONDANCE),
  };
}

/**
 * Recommandations : correspondances au-dessus de 50 % pour les cours de la grille qui ne sont ni « À faire en
 * échange » ni « Déjà complétés » (ordre du fichier conservé).
 */
export function recommandations(
  correspondances: readonly Correspondance[],
  siglesDeLaGrille: readonly string[],
  choix: { dejaCompletes: readonly string[]; aFaireEnEchange: readonly string[] },
): Correspondance[] {
  const exclus = new Set([...choix.dejaCompletes, ...choix.aFaireEnEchange]);
  const candidats = new Set(siglesDeLaGrille.filter((s) => !exclus.has(s)));
  return correspondances.filter((c) => candidats.has(c.sigle) && c.pourcentage > SEUIL_CORRESPONDANCE);
}
