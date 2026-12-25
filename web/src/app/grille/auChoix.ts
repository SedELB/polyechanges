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
export interface CoursAffiche extends CoursGrille {
  /** La case qu'il remplit (`cleCase`), et son emplacement dans la case ; absents pour un cours de la grille officielle. */
  case?: string;
  rang?: number;
  /** Le site ne l'a comparé à aucun cours : ne pas dire qu'il n'a pas d'équivalent. */
  sansComparaison?: true;
  /** Un cours libre : n'importe quel cours de l'université d'accueil, à choisir une fois l'université connue. */
  libre?: true;
  /** Une case cochée sans dire quel cours : elle compte ses crédits, et porte un nom à la place d'un sigle. */
  sansCours?: true;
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
  /** Les cours qu'elle ne propose pas : ceux de la concentration ont leurs propres cases. */
  exclus: ReadonlySet<string>;
  /** Poly y accepte aussi des cours d'un autre établissement : elle peut recevoir un cours libre. */
  libre: boolean;
}

/** La place d'un seul cours dans la grille : une case de 6 crédits en a deux. */
export interface Emplacement {
  /** Le reconnaît d'une visite à l'autre : la case et le rang. */
  id: string;
  cle: string;
  rang: number;
  section: SectionVide;
  credits: number | null;
  position: PositionGrille;
  /** Le cours choisi, ou `null`. */
  cours: CoursAffiche | null;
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
  const cases = grille.sectionsVides.map((section) => {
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
  const concentration = new Set(cases.filter((c) => c.section.type === 'specialises').flatMap((c) => c.listes.flatMap((l) => l.sigles)));
  return cases.map((c) => ({
    ...c,
    exclus: c.section.type === 'choix' ? concentration : new Set<string>(),
    libre: c.section.type === 'choix' && c.listes.some((l) => l.autres.some((a) => /hors établissement/i.test(a))),
  }));
}

const CREDITS_D_UN_COURS = 3;
/** L'ordre des cases dans un trimestre. */
const ORDRE_CASES: Record<SectionVide['type'], number> = { specialises: 0, orientations: 1, choix: 2, 'projet-integrateur': 3 };

/** Le nombre de cours qu'une case demande : un par tranche de 3 crédits, un seul pour un projet. */
export function tailleCase({ type, credits }: SectionVide): number {
  return type === 'projet-integrateur' || credits === null ? 1 : Math.max(1, Math.ceil(credits / CREDITS_D_UN_COURS));
}

/** Les crédits d'un seul emplacement d'une case. */
function creditsDe({ type, credits }: SectionVide, rang: number): number | null {
  return type === 'projet-integrateur' || credits === null ? credits : Math.min(CREDITS_D_UN_COURS, credits - rang * CREDITS_D_UN_COURS);
}

/**
 * Le trimestre d'un emplacement. Les grilles 2022 à 2024 ne placent pas toutes leurs cases : elles suivent la répartition
 * que Poly publie dans celles de 2025 et 2026, pour les mêmes crédits.
 */
function positionDe(section: SectionVide, rang: number): PositionGrille {
  if (section.position) return section.position;
  const taille = tailleCase(section);
  if (section.type === 'specialises' && taille === 3 && rang === 0) return { annee: 3, trimestre: 'hiver', libelle: null };
  const automne = section.type === 'choix' || taille <= 3 || rang < taille / 2;
  return { annee: 4, trimestre: automne ? 'automne' : 'hiver', libelle: null };
}

/** Les emplacements d'une grille, avec le cours choisi pour chacun. */
export function emplacementsDe(grille: GrilleAffichee): Emplacement[] {
  return grille.sectionsVides
    .flatMap((section) => {
      const cle = cleCase(section);
      return Array.from({ length: tailleCase(section) }, (_, rang) => ({
        id: `${cle}#${rang}`,
        cle,
        rang,
        section,
        credits: creditsDe(section, rang),
        position: positionDe(section, rang),
        cours: grille.cours.find((c) => c.case === cle && c.rang === rang) ?? null,
      }));
    })
    .sort((a, b) => ORDRE_CASES[a.section.type] - ORDRE_CASES[b.section.type]);
}

/** Vrai quand Poly accepte tout cours du baccalauréat, sans publier de liste. */
export const estLibre = (l: ListeCours): boolean => l.sigles.length === 0 && l.autres.some((a) => /^cours du baccalauréat offerts à Polytechnique/i.test(a));

/** Les cours d'une liste ; pour une liste libre, tous les cours au choix connus, sauf les projets : ils ont leur case. */
export function coursDe(liste: ListeCours, options: FichierOptions, exclus: ReadonlySet<string> = new Set()): CoursOption[] {
  const cours = estLibre(liste)
    ? options.cours.filter((c) => c.comparaison !== 'projet-ou-stage')
    : liste.sigles.flatMap((s) => options.cours.find((c) => c.sigle === s) ?? []);
  return cours.filter((c) => !exclus.has(c.sigle));
}

/** Ce qu'on peut faire d'un cours dans un emplacement. */
export type EtatOption =
  | { etat: 'choisi' | 'possible' }
  /** Il est déjà dans la grille, ou choisi pour un autre emplacement. */
  | { etat: 'ailleurs'; cours: CoursAffiche };

export function etatOption(sigle: string, place: Pick<Emplacement, 'cle' | 'rang'>, grille: GrilleAffichee): EtatOption {
  const deja = grille.cours.find((c) => c.sigle === sigle);
  if (!deja) return { etat: 'possible' };
  return deja.case === place.cle && deja.rang === place.rang ? { etat: 'choisi' } : { etat: 'ailleurs', cours: deja };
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
  return cases.filter((c) => c.orientations.length > 0).flatMap((c) => (choix.auChoix?.[c.cle] ?? []).filter(Boolean));
}

/** Le premier emplacement libre d'une case. Une liste de cours garde les emplacements vides : `['', 'INF8215']`. */
function premierLibre(liste: readonly string[]): number {
  const i = liste.indexOf('');
  return i < 0 ? liste.length : i;
}

/** Écrit un sigle dans un emplacement, et dans l'échange si on le demande. Le cours qui s'y trouvait s'en va. */
function placer(choix: ChoixGrille, cle: string, sigle: string, enEchange: boolean, rang?: number): ChoixGrille {
  const liste = [...(choix.auChoix?.[cle] ?? [])];
  const place = rang ?? premierLibre(liste);
  const avant = liste[place];
  while (liste.length < place) liste.push('');
  liste[place] = sigle;
  const echange = choix.aFaireEnEchange.filter((s) => s !== avant && s !== sigle);
  return {
    ...choix,
    dejaCompletes: choix.dejaCompletes.filter((s) => s !== avant),
    aFaireEnEchange: enEchange ? [...echange, sigle] : echange,
    auChoix: { ...choix.auChoix, [cle]: liste },
  };
}

/** Met un cours dans un emplacement et dans l'échange, sauf un projet : il n'est comparé à aucun cours. */
export function poser(choix: ChoixGrille, c: Pick<CaseGrille, 'cle'>, cours: CoursOption, orientation: string | null, rang?: number): ChoixGrille {
  const enEchange = cours.comparaison !== 'projet-ou-stage' && !jamaisAuContrat(cours);
  return { ...placer(choix, c.cle, cours.sigle, enEchange, rang), orientation: orientation ?? choix.orientation ?? null };
}

/** Un cours libre n'a pas de sigle à Poly : ce nom en tient lieu, avec le rang de sa case parmi celles qui l'acceptent. */
const SIGLE_LIBRE = /^Cours libre \d+$/;
/** Le nom d'une case cochée sans dire quel cours. */
const SANS_COURS = /^(Cours libre \d+|Cours au choix \d+|Projet intégrateur)$/;

/** Vrai pour une case qui se coche comme un cours : tout, sauf la concentration et les orientations, où le cours compte. */
export const seCoche = ({ type }: Pick<SectionVide, 'type'>): boolean => type === 'choix' || type === 'projet-integrateur';

/** Coche une case sans dire quel cours. En échange, seul un cours libre le permet : les autres se comparent, donc se choisissent. */
export function cocherCase(
  choix: ChoixGrille,
  cases: readonly CaseGrille[],
  grille: GrilleAffichee,
  place: Pick<Emplacement, 'id' | 'cle' | 'rang' | 'section'>,
  mode: 'complete' | 'echange',
): { sigle: string; choix: ChoixGrille } {
  const estCaseLibre = (cle: string): boolean => cases.some((c) => c.libre && c.cle === cle);
  const libre = estCaseLibre(place.cle);
  const pareilles = emplacementsDe(grille).filter((e) => e.section.type === 'choix' && estCaseLibre(e.cle) === libre);
  const rang = pareilles.findIndex((e) => e.id === place.id) + 1;
  const sigle = place.section.type === 'projet-integrateur' ? 'Projet intégrateur' : `Cours ${libre ? 'libre' : 'au choix'} ${rang}`;
  const pose = placer(choix, place.cle, sigle, mode === 'echange', place.rang);
  return { sigle, choix: mode === 'complete' ? { ...pose, dejaCompletes: [...pose.dejaCompletes, sigle] } : pose };
}

/** Vide les emplacements de ces cours, sans déplacer les autres. */
function vider(liste: readonly string[], sigles: readonly string[]): string[] {
  const apres = liste.map((s) => (sigles.includes(s) ? '' : s));
  while (apres.at(-1) === '') apres.pop();
  return apres;
}

/** Enlève des cours de leur case et de tout ce qui était coché ; sans cours d'orientation, elle redevient libre. */
export function retirer(choix: ChoixGrille, sigles: readonly string[], cases: readonly CaseGrille[]): ChoixGrille {
  const garde = (s: string): boolean => !sigles.includes(s);
  const apres: ChoixGrille = {
    ...choix,
    dejaCompletes: choix.dejaCompletes.filter(garde),
    aFaireEnEchange: choix.aFaireEnEchange.filter(garde),
    auChoix: Object.fromEntries(Object.entries(choix.auChoix ?? {}).map(([cle, l]) => [cle, vider(l, sigles)])),
  };
  return coursOrientation(cases, apres).length > 0 ? apres : { ...apres, orientation: null };
}

/** Un cours au choix comme un cours de la grille, à la place qu'il prend ou prendrait. */
export function enCoursAffiche(o: CoursOption, options: Pick<FichierOptions, 'source'>, section: SectionVide, rang: number): CoursAffiche {
  const { sigle, titre, credits, heures, prealables, corequis } = o;
  return {
    sigle, titre, credits, heures, prealables, corequis,
    position: positionDe(section, rang),
    source: { url: o.lien, consulteLe: options.source.consulteLe },
    lien: o.lien,
    case: cleCase(section),
    rang,
    ...(o.comparaison === 'orientation' && { sansComparaison: true as const }),
  };
}

/** La grille officielle et les cours choisis. Un sigle inconnu, ou déjà dans la grille, est ignoré. */
export function grilleAvecChoix(grille: Grille, options: FichierOptions, choix: ChoixGrille): GrilleAffichee {
  const cours: CoursAffiche[] = [...grille.cours];
  for (const section of grille.sectionsVides) {
    const cle = cleCase(section);
    for (const [rang, sigle] of (choix.auChoix?.[cle] ?? []).entries()) {
      if (cours.some((c) => c.sigle === sigle)) continue;
      if (SANS_COURS.test(sigle)) {
        // Décochée, elle n'est plus rien : la case redevient vide.
        const enEchange = choix.aFaireEnEchange.includes(sigle);
        if (!enEchange && !choix.dejaCompletes.includes(sigle)) continue;
        cours.push({
          sigle, titre: enEchange ? 'À choisir là-bas' : '', credits: creditsDe(section, rang), heures: null, prealables: [], corequis: [],
          position: positionDe(section, rang), source: options.source, case: cle, rang, sansCours: true, ...(SIGLE_LIBRE.test(sigle) && { libre: true as const }),
        });
        continue;
      }
      const o = options.cours.find((c) => c.sigle === sigle);
      if (o) cours.push(enCoursAffiche(o, options, section, rang));
    }
  }
  return { ...grille, cours };
}
