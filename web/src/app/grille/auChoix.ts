import {
  type CoursGrille,
  type CoursOption,
  type FichierOptions,
  type Grille,
  jamaisAuContrat,
  type ListeCours,
  type PositionGrille,
  type SectionVide,
} from '@shared/mvp';
import type { ChoixGrille } from '../parcours/parcours';

/**
 * Les cases que la grille laisse à remplir (cours au choix, spécialisés, orientation, projet) et les cours qu'on y met.
 * La grille affichée est la grille officielle plus ces cours : le reste du site les traite comme les autres.
 */

/** Un cours de la grille affichée : de la grille officielle, ou choisi pour une case. */
export interface CoursAffiche extends Omit<CoursGrille, 'position'> {
  /** `null` : choisi pour une case que le PDF ne place dans aucun trimestre. */
  position: PositionGrille | null;
  /** La case qu'il remplit (`cleCase`) ; absent pour un cours de la grille officielle. */
  case?: string;
  /** Le site ne l'a comparé à aucun cours : ne pas dire qu'il n'a pas d'équivalent. */
  sansComparaison?: true;
}

export interface GrilleAffichee extends Omit<Grille, 'cours'> {
  cours: CoursAffiche[];
}

export interface Orientation {
  nom: string;
  listes: ListeCours[];
}

/** Une case à remplir, avec ce que Poly publie pour elle. */
export interface CaseGrille {
  cle: string;
  section: SectionVide;
  /** Ses listes ; vide pour une orientation, ou si Poly n'en publie aucune. */
  listes: ListeCours[];
  /** Les orientations qui peuvent la remplir ; vide si ce n'est pas une case d'orientation. */
  orientations: Orientation[];
}

/** Reconnaît une case d'une visite à l'autre : son libellé et son trimestre. */
export function cleCase({ libelle, position }: SectionVide): string {
  return `${libelle}@${position ? `${position.annee}-${position.trimestre}` : ''}`;
}

/** « 3. Mathématiques de l'ingénieur (12 crédits) » donne « Mathématiques de l'ingénieur » ; `null` si ce n'est pas une orientation. */
function nomOrientation(groupe: string): string | null {
  if (!/^(\d+\.|Orientation personnalisée)/.test(groupe)) return null;
  return groupe.replace(/^\d+\.\s*/, '').replace(/\s*\([^)]*\)\s*$/, '');
}

export function casesDe(grille: Pick<Grille, 'concentration' | 'sectionsVides'>, options: FichierOptions): CaseGrille[] {
  return grille.sectionsVides.map((section) => {
    const lien = options.sections.find(
      (s) => s.concentration === grille.concentration && s.type === section.type && s.libelle === section.libelle,
    );
    const listes: ListeCours[] = [];
    const orientations: Orientation[] = [];
    for (const id of lien?.listes ?? []) {
      const liste = options.listes.find((l) => l.id === id);
      if (!liste) continue;
      const nom = nomOrientation(liste.groupe);
      if (nom === null) {
        listes.push(liste);
        continue;
      }
      const deja = orientations.find((o) => o.nom === nom);
      if (deja) deja.listes.push(liste);
      else orientations.push({ nom, listes: [liste] });
    }
    return { cle: cleCase(section), section, listes, orientations };
  });
}

/** Vrai quand Poly accepte tout cours du baccalauréat, sans publier de liste. */
export const estLibre = (l: ListeCours): boolean => l.sigles.length === 0 && l.autres.some((a) => /^cours du baccalauréat offerts à Polytechnique/i.test(a));

/** Les cours d'une liste ; pour une liste libre, tous les cours au choix connus. */
export function coursDe(liste: ListeCours, options: FichierOptions): CoursOption[] {
  return estLibre(liste) ? options.cours : liste.sigles.flatMap((s) => options.cours.find((c) => c.sigle === s) ?? []);
}

/** Les crédits déjà choisis pour une case. */
export function creditsPoses(grille: GrilleAffichee, cle: string): number {
  return grille.cours.reduce((t, c) => (c.case === cle ? t + (c.credits ?? 0) : t), 0);
}

/** Ce qu'on peut faire d'un cours dans une case. */
export type EtatOption =
  | { etat: 'choisi' | 'possible' | 'pleine' }
  /** Il est déjà dans la grille, ou choisi pour une autre case. */
  | { etat: 'ailleurs'; cours: CoursAffiche };

/** Une case pas encore pleine accepte un cours trop gros : INF8245AE (4 cr.) ne se combine à aucun autre sans dépasser. */
export function etatOption(sigle: string, { cle, section }: CaseGrille, grille: GrilleAffichee): EtatOption {
  const deja = grille.cours.find((c) => c.sigle === sigle);
  if (deja) return deja.case === cle ? { etat: 'choisi' } : { etat: 'ailleurs', cours: deja };
  return { etat: section.credits !== null && creditsPoses(grille, cle) >= section.credits ? 'pleine' : 'possible' };
}

/** L'orientation d'une case : la seule qu'elle accepte, sinon celle déjà commencée. */
export function orientationDe(c: CaseGrille, choix: ChoixGrille): Orientation | null {
  return c.orientations.length === 1 ? c.orientations[0] : (c.orientations.find((o) => o.nom === choix.orientation) ?? null);
}

/** Vrai pour la case d'une orientation alors qu'une autre est commencée. */
export function dAutreOrientation(c: CaseGrille, choix: ChoixGrille): boolean {
  return !!choix.orientation && c.orientations.length > 0 && !c.orientations.some((o) => o.nom === choix.orientation);
}

/** Les cours choisis dans des cases d'orientation. */
export function coursOrientation(cases: readonly CaseGrille[], choix: ChoixGrille): string[] {
  return cases.filter((c) => c.orientations.length > 0).flatMap((c) => choix.auChoix?.[c.cle] ?? []);
}

/** Met un cours dans une case et dans l'échange, sauf un projet : il n'est comparé à aucun cours. */
export function poser(choix: ChoixGrille, c: CaseGrille, cours: CoursOption, orientation: string | null): ChoixGrille {
  const enEchange = cours.comparaison !== 'projet-ou-stage' && !jamaisAuContrat(cours);
  return {
    ...choix,
    aFaireEnEchange: enEchange ? [...choix.aFaireEnEchange, cours.sigle] : choix.aFaireEnEchange,
    auChoix: { ...choix.auChoix, [c.cle]: [...(choix.auChoix?.[c.cle] ?? []), cours.sigle] },
    orientation: orientation ?? choix.orientation ?? null,
  };
}

/** Enlève des cours de leur case et de tout ce qui était coché ; sans cours d'orientation, elle redevient libre. */
export function retirer(choix: ChoixGrille, sigles: readonly string[], cases: readonly CaseGrille[]): ChoixGrille {
  const garde = (s: string): boolean => !sigles.includes(s);
  const apres: ChoixGrille = {
    ...choix,
    dejaCompletes: choix.dejaCompletes.filter(garde),
    aFaireEnEchange: choix.aFaireEnEchange.filter(garde),
    auChoix: Object.fromEntries(Object.entries(choix.auChoix ?? {}).map(([cle, l]) => [cle, l.filter(garde)])),
  };
  return coursOrientation(cases, apres).length > 0 ? apres : { ...apres, orientation: null };
}

/** La grille officielle et les cours choisis. Un sigle inconnu, ou déjà dans la grille, est ignoré. */
export function grilleAvecChoix(grille: Grille, options: FichierOptions, choix: ChoixGrille): GrilleAffichee {
  const cours: CoursAffiche[] = [...grille.cours];
  for (const section of grille.sectionsVides) {
    const cle = cleCase(section);
    for (const sigle of choix.auChoix?.[cle] ?? []) {
      const o = options.cours.find((c) => c.sigle === sigle);
      if (!o || cours.some((c) => c.sigle === sigle)) continue;
      const { titre, credits, heures, prealables, corequis } = o;
      cours.push({
        sigle, titre, credits, heures, prealables, corequis,
        position: section.position,
        source: { url: o.lien, consulteLe: options.source.consulteLe },
        case: cle,
        ...(o.comparaison === 'orientation' && { sansComparaison: true as const }),
      });
    }
  }
  return { ...grille, cours };
}
