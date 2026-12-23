import type { CoursOption, FichierOptions } from '@shared/mvp';
import {
  type CaseGrille,
  type CoursAffiche,
  coursDe,
  creditsPoses,
  dAutreOrientation,
  estLibre,
  etatOption,
  type GrilleAffichee,
} from '../grille/auChoix';
import { titreSection } from '../grille/disposition';
import type { ChoixGrille } from '../parcours/parcours';

/**
 * Les cours au choix vus depuis une université : ceux qui y ont un équivalent, rangés par case de la grille à remplir.
 * Les projets n'y sont pas : ils ne sont comparés à aucun cours.
 */

/** Des cases qui acceptent les mêmes cours : les cours spécialisés de deux trimestres, ou les cases d'une orientation. */
export interface Bloc {
  cle: string;
  titre: string;
  /** L'orientation que ces cours commencent ; `null` hors d'une orientation. */
  orientation: string | null;
  cases: CaseGrille[];
  /** Poly ne publie pas de liste : tous les cours au choix connus. */
  libre: boolean;
  /** Nombre de cours de la liste, sans ceux que la grille impose déjà. */
  total: number;
  /** Ceux qui ont un équivalent là-bas, dans l'ordre de la liste. */
  cours: CoursOption[];
}

const listesDe = (c: CaseGrille, orientation: string | null) =>
  orientation === null ? c.listes : (c.orientations.find((o) => o.nom === orientation)?.listes ?? []);

/**
 * Les blocs d'une grille, dans l'ordre de ses cases, puis les orientations : celles qui ont le plus de cours faisables
 * d'abord, et celle qui accepte tout en dernier. Une orientation commencée cache les autres.
 */
export function blocsFaisables(
  cases: readonly CaseGrille[],
  options: FichierOptions,
  grille: GrilleAffichee,
  couverts: ReadonlySet<string>,
  choix: ChoixGrille,
): Bloc[] {
  const imposes = new Set(grille.cours.filter((c) => !c.case).map((c) => c.sigle));
  const blocs = new Map<string, Bloc>();
  const ajouter = (c: CaseGrille, orientation: string | null): void => {
    const listes = listesDe(c, orientation);
    if (listes.length === 0) return;
    const cle = orientation ?? listes.map((l) => l.id).join('+');
    const bloc = blocs.get(cle) ?? { cle, titre: orientation ?? titreSection(c.section), orientation, cases: [], libre: true, total: 0, cours: [] };
    bloc.cases.push(c);
    blocs.set(cle, bloc);
  };
  for (const c of cases) {
    if (c.section.type === 'projet-integrateur' || dAutreOrientation(c, choix)) continue;
    if (c.orientations.length === 0) ajouter(c, null);
    for (const o of c.orientations) if (!choix.orientation || o.nom === choix.orientation) ajouter(c, o.nom);
  }
  for (const b of blocs.values()) {
    const listes = b.cases.flatMap((c) => listesDe(c, b.orientation));
    const cours = [...new Set(listes.flatMap((l) => coursDe(l, options)))].filter((c) => !imposes.has(c.sigle));
    b.libre = listes.every(estLibre);
    b.total = cours.length;
    b.cours = cours.filter((c) => couverts.has(c.sigle));
  }
  const tous = [...blocs.values()];
  return [
    ...tous.filter((b) => b.orientation === null),
    ...tous.filter((b) => b.orientation !== null).sort((a, b) => Number(a.libre) - Number(b.libre) || b.cours.length - a.cours.length),
  ];
}

/** Combien de cours différents sont faisables : un cours peut être dans plusieurs blocs. */
export const nombreFaisables = (blocs: readonly Bloc[]): number => new Set(blocs.flatMap((b) => b.cours.map((c) => c.sigle))).size;

/** Les crédits déjà choisis dans les cases d'un bloc, et ceux qu'elles demandent (`null` si une case ne le dit pas). */
export function creditsDuBloc(b: Bloc, grille: GrilleAffichee): { poses: number; credits: number | null } {
  return {
    poses: b.cases.reduce((t, c) => t + creditsPoses(grille, c.cle), 0),
    credits: b.cases.reduce<number | null>((t, c) => (t === null || c.section.credits === null ? null : t + c.section.credits), 0),
  };
}

/** Ce qu'on peut faire d'un cours dans un bloc. */
export type EtatFaisable =
  | { etat: 'choisi' | 'ailleurs'; cours: CoursAffiche }
  /** La première de ses cases qui a de la place. */
  | { etat: 'possible'; laCase: CaseGrille }
  | { etat: 'pleine' };

export function etatFaisable(cours: CoursOption, b: Bloc, options: FichierOptions, grille: GrilleAffichee): EtatFaisable {
  const deja = grille.cours.find((c) => c.sigle === cours.sigle);
  if (deja) return { etat: b.cases.some((c) => c.cle === deja.case) ? 'choisi' : 'ailleurs', cours: deja };
  const laCase = b.cases.find(
    (c) =>
      listesDe(c, b.orientation).some((l) => coursDe(l, options).includes(cours)) && etatOption(cours.sigle, c, grille).etat === 'possible',
  );
  return laCase ? { etat: 'possible', laCase } : { etat: 'pleine' };
}
