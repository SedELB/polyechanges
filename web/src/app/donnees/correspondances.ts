import { comparerPaires, type Correspondance, placeDe } from '@shared/mvp';

/** Les correspondances de cours de Poly choisis, séparées selon l'avis de la relecture ; les meilleures d'abord. */
export interface CorrespondancesSeparees {
  /** Équivalence jugée élevée ou moyenne : proposées en premier. */
  equivalentes: Correspondance[];
  /** Équivalence jugée faible, ou paire pas encore relue. */
  aPart: Correspondance[];
  /** Jugées non équivalentes. */
  ecartees: Correspondance[];
}

/** Les correspondances des cours de Poly `sigles` (« À faire en échange »). */
export function separerCorrespondances(correspondances: readonly Correspondance[], sigles: readonly string[]): CorrespondancesSeparees {
  const choisis = new Set(sigles);
  const toutes = correspondances.filter((c) => choisis.has(c.sigle)).sort(comparerPaires);
  return {
    equivalentes: toutes.filter((c) => placeDe(c) === 'equivalente'),
    aPart: toutes.filter((c) => placeDe(c) === 'a-part'),
    ecartees: toutes.filter((c) => placeDe(c) === 'ecartee'),
  };
}

/**
 * Recommandations : les équivalences élevées ou moyennes pour les cours de la grille qui ne sont ni « À faire en
 * échange » ni « Déjà complétés », les meilleures d'abord.
 */
export function recommandations(
  correspondances: readonly Correspondance[],
  siglesDeLaGrille: readonly string[],
  choix: { dejaCompletes: readonly string[]; aFaireEnEchange: readonly string[] },
): Correspondance[] {
  const exclus = new Set([...choix.dejaCompletes, ...choix.aFaireEnEchange]);
  const candidats = new Set(siglesDeLaGrille.filter((s) => !exclus.has(s)));
  return correspondances.filter((c) => candidats.has(c.sigle) && placeDe(c) === 'equivalente').sort(comparerPaires);
}

/** Les correspondances d'un cours de Poly. */
export interface CorrespondancesDuCours {
  sigle: string;
  /** Les meilleures d'abord. */
  paires: Correspondance[];
}

/** Regroupe les correspondances par cours de Poly, dans l'ordre de `sigles` (les cours sans paire sont gardés, vides). */
export function parCours(correspondances: readonly Correspondance[], sigles: readonly string[]): CorrespondancesDuCours[] {
  return sigles.map((sigle) => ({
    sigle,
    paires: correspondances.filter((c) => c.sigle === sigle).sort(comparerPaires),
  }));
}
