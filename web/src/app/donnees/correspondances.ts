import { type Correspondance, SEUIL_A_PART, SEUIL_CORRESPONDANCE } from '@shared/mvp';

/** Les correspondances de cours de Poly choisis, séparées aux seuils du cahier. */
export interface CorrespondancesSeparees {
  /** Au-dessus de 50 % : affichées (ordre du fichier conservé). */
  auDessus: Correspondance[];
  /** De 25 % à 50 % (inclus) : affichées à part, triées par % décroissant. Sous 25 % : retirées. */
  aPart: Correspondance[];
  /** Jugées non équivalentes par la relecture : hors des deux listes, triées par % décroissant. */
  ecartees: Correspondance[];
}

const ecartee = (c: Correspondance): boolean => c.relecture?.jugement === 'pas-equivalent';

/** Tri par % décroissant ; à % égal, l'ordre du fichier est conservé (tri stable). */
function parPourcentageDecroissant(a: Correspondance, b: Correspondance): number {
  return b.pourcentage - a.pourcentage;
}

/** Les correspondances des cours de Poly `sigles` (« À faire en échange »). */
export function separerCorrespondances(correspondances: readonly Correspondance[], sigles: readonly string[]): CorrespondancesSeparees {
  const choisis = new Set(sigles);
  const toutes = correspondances.filter((c) => choisis.has(c.sigle) && c.pourcentage >= SEUIL_A_PART);
  const retenues = toutes.filter((c) => !ecartee(c));
  return {
    auDessus: retenues.filter((c) => c.pourcentage > SEUIL_CORRESPONDANCE),
    aPart: retenues
      .filter((c) => c.pourcentage <= SEUIL_CORRESPONDANCE)
      .sort(parPourcentageDecroissant),
    ecartees: toutes.filter(ecartee).sort(parPourcentageDecroissant),
  };
}

/**
 * Recommandations : correspondances au-dessus de 50 % pour les cours de la grille qui ne sont ni « À faire en
 * échange » ni « Déjà complétés » (ordre du fichier conservé), sauf celles que la relecture écarte.
 */
export function recommandations(
  correspondances: readonly Correspondance[],
  siglesDeLaGrille: readonly string[],
  choix: { dejaCompletes: readonly string[]; aFaireEnEchange: readonly string[] },
): Correspondance[] {
  const exclus = new Set([...choix.dejaCompletes, ...choix.aFaireEnEchange]);
  const candidats = new Set(siglesDeLaGrille.filter((s) => !exclus.has(s)));
  return correspondances.filter((c) => candidats.has(c.sigle) && c.pourcentage > SEUIL_CORRESPONDANCE && !ecartee(c));
}

/** Les correspondances d'un cours de Poly. */
export interface CorrespondancesDuCours {
  sigle: string;
  /** Triées par % décroissant. */
  paires: Correspondance[];
}

/** Regroupe les correspondances par cours de Poly, dans l'ordre de `sigles` (les cours sans paire sont gardés, vides). */
export function parCours(correspondances: readonly Correspondance[], sigles: readonly string[]): CorrespondancesDuCours[] {
  return sigles.map((sigle) => ({
    sigle,
    paires: correspondances.filter((c) => c.sigle === sigle).sort(parPourcentageDecroissant),
  }));
}
