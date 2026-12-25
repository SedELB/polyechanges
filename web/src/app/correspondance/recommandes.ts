import { comparerPaires, type Correspondance, type CoursOption, type FichierOptions, jamaisAuContrat } from '@shared/mvp';
import { recommandations } from '../donnees/correspondances';
import {
  type CaseGrille,
  type CoursAffiche,
  coursDe,
  dAutreOrientation,
  type Emplacement,
  emplacementsDe,
  enCoursAffiche,
  type GrilleAffichee,
  orientationDe,
} from '../grille/auChoix';
import type { ChoixGrille } from '../parcours/parcours';

/** Une case vide de la grille, et le cours au choix qui la remplirait. */
export interface PlaceLibre {
  laCase: CaseGrille;
  emplacement: Emplacement;
  option: CoursOption;
  orientation: string | null;
}

/** Un cours de Poly pas encore choisi, et le meilleur cours d'accueil qui le vaut. */
export interface Recommande {
  cours: CoursAffiche;
  paire: Correspondance;
  /** La case qu'il remplirait ; `null` pour un cours que la grille impose. */
  place: PlaceLibre | null;
}

/** Les cours au choix qui entrent encore dans une case vide, chacun avec la première qui l'accepte. */
function coursPossibles(grille: GrilleAffichee, choix: ChoixGrille, cases: readonly CaseGrille[], options: FichierOptions): PlaceLibre[] {
  const deja = new Set(grille.cours.map((c) => c.sigle));
  const places: PlaceLibre[] = [];
  for (const emplacement of emplacementsDe(grille)) {
    const laCase = cases.find((c) => c.cle === emplacement.cle);
    if (!laCase || emplacement.cours || laCase.section.type === 'projet-integrateur' || dAutreOrientation(laCase, choix)) continue;
    // Une orientation pas encore commencée se choisit dans la grille : on ne la choisit pas à la place de l'étudiant.
    const orientation = orientationDe(laCase, choix);
    for (const option of (orientation?.listes ?? laCase.listes).flatMap((l) => coursDe(l, options, laCase.exclus))) {
      if (deja.has(option.sigle)) continue;
      deja.add(option.sigle);
      places.push({ laCase, emplacement, option, orientation: orientation?.nom ?? null });
    }
  }
  return places;
}

/**
 * Les cours de l'université qui ont une équivalence élevée ou moyenne avec un cours encore à faire : ceux de la grille, et
 * ceux qui entrent dans une case vide. Les meilleurs avis d'abord ; à avis égal, les cours de la grille. Un cours
 * d'accueil déjà retenu n'est pas proposé une deuxième fois.
 */
export function coursRecommandes(
  correspondances: readonly Correspondance[],
  grille: GrilleAffichee,
  choix: ChoixGrille,
  cases: readonly CaseGrille[],
  options: FichierOptions | null,
  dejaRetenus: ReadonlySet<string>,
): Recommande[] {
  const places = new Map((options ? coursPossibles(grille, choix, cases, options) : []).map((p) => [p.option.sigle, p]));
  const parSigle = new Map(grille.cours.filter((c) => !jamaisAuContrat(c)).map((c) => [c.sigle, c]));
  const vus = new Set<string>();
  return recommandations(correspondances.filter((c) => !dejaRetenus.has(c.coursHote)), [...parSigle.keys(), ...places.keys()], choix)
    .flatMap((paire): Recommande[] => {
      if (vus.has(paire.sigle)) return [];
      vus.add(paire.sigle);
      const place = places.get(paire.sigle) ?? null;
      const cours = place ? enCoursAffiche(place.option, options!, place.emplacement.section, place.emplacement.rang) : parSigle.get(paire.sigle)!;
      return [{ cours, paire, place }];
    })
    .sort((a, b) => rang(a) - rang(b) || Number(!!a.place) - Number(!!b.place) || comparerPaires(a.paire, b.paire));
}

const rang = ({ paire }: Recommande): number => (paire.relecture?.jugement === 'elevee' ? 0 : 1);
