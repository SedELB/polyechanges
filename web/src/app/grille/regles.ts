import { CHARGE_ECHANGE, type Exigence, jamaisAuContrat } from '@shared/mvp';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import type { CoursAffiche, GrilleAffichee } from './auChoix';

/**
 * Règles de la grille (cahier, décisions du 14 déc. 2026) :
 * - un cours « Déjà complété » coche ses préalables avec lui : s'il est fait, ils le sont (`completer`) ; en « À faire en échange »,
 *   un préalable qui manque avertit ; il n'est respecté que par un cours « Déjà complété » ;
 * - un préalable en crédits se vérifie avec le total des crédits connus « Déjà complétés » (un cours aux crédits
 *   `null` n'y compte pas) ;
 * - un corequis ne bloque jamais : il avertit tant que l'autre cours n'est pas coché aussi (« Déjà complété » pour un
 *   cours déjà complété ; « Déjà complété » ou « À faire en échange » pour un cours de l'échange) ;
 * - SSH3501 et la communication de 1 crédit ne se cochent jamais « À faire en échange » (règle du Registrariat,
 *   `REGLE_JAMAIS_AU_CONTRAT`) ;
 * - un préalable dont aucun sigle n'est dans la grille ne bloque pas : il s'affiche en texte.
 */

/**
 * Écart à la charge que Poly demande pour un trimestre d'échange (12 à 15 crédits, `CHARGE_ECHANGE`) ; `null` si elle
 * est respectée, ou si aucun cours n'est encore coché.
 */
export function ecartDeCharge(credits: number): 'sous' | 'au-dessus' | null {
  if (credits > CHARGE_ECHANGE.max) return 'au-dessus';
  return credits > 0 && credits < CHARGE_ECHANGE.min ? 'sous' : null;
}

export type GenreExigence = 'prealable' | 'corequis';

/** Une exigence non respectée d'un cours. */
export interface ExigenceManquante {
  genre: GenreExigence;
  exigence: Exigence;
}

/** Le mode dans lequel un cours est coché, ou `null`. */
export function modeDe(sigle: string, choix: ChoixGrille): Mode | null {
  if (choix.dejaCompletes.includes(sigle)) return 'complete';
  if (choix.aFaireEnEchange.includes(sigle)) return 'echange';
  return null;
}

/** Total des crédits connus des cours de la grille cochés dans `mode` (un cours aux crédits `null` ne compte pas). */
export function totalCredits(grille: GrilleAffichee, choix: ChoixGrille, mode: Mode): number {
  const coches = new Set(mode === 'complete' ? choix.dejaCompletes : choix.aFaireEnEchange);
  return grille.cours.reduce((total, c) => (coches.has(c.sigle) && c.credits !== null ? total + c.credits : total), 0);
}

/** Une exigence « cours » dont aucun sigle n'est dans la grille : affichée en texte, jamais vérifiée. */
export function estHorsGrille(exigence: Exigence, grille: GrilleAffichee): boolean {
  return exigence.type === 'cours' && !exigence.sigles.some((s) => grille.cours.some((c) => c.sigle === s));
}

/** Texte d'une exigence : « INF1005C ou INF1007 », « 55 crédits ». */
export function texteExigence(exigence: Exigence): string {
  return exigence.type === 'cours' ? exigence.sigles.join(' ou ') : `${exigence.credits} crédits`;
}

/**
 * Les exigences non respectées de `cours` s'il était coché dans `mode`, avec les autres choix de `choix` (le cours
 * lui-même n'y compte pas). Les exigences hors grille sont ignorées.
 */
export function exigencesManquantes(grille: GrilleAffichee, cours: CoursAffiche, mode: Mode, choix: ChoixGrille): ExigenceManquante[] {
  const autres: ChoixGrille = {
    dejaCompletes: choix.dejaCompletes.filter((s) => s !== cours.sigle),
    aFaireEnEchange: choix.aFaireEnEchange.filter((s) => s !== cours.sigle),
  };
  const completes = new Set(autres.dejaCompletes);
  const coches = new Set(mode === 'complete' ? autres.dejaCompletes : [...autres.dejaCompletes, ...autres.aFaireEnEchange]);
  const creditsCompletes = totalCredits(grille, autres, 'complete');

  const respectee = (exigence: Exigence, respectants: Set<string>): boolean => {
    if (exigence.type === 'credits') return creditsCompletes >= exigence.credits;
    return estHorsGrille(exigence, grille) || exigence.sigles.some((s) => respectants.has(s));
  };

  return [
    ...cours.prealables.filter((e) => !respectee(e, completes)).map((exigence) => ({ genre: 'prealable' as const, exigence })),
    ...cours.corequis.filter((e) => !respectee(e, coches)).map((exigence) => ({ genre: 'corequis' as const, exigence })),
  ];
}

/** Résultat d'un clic sur un cours. */
export type ResultatBascule =
  | { accepte: true; choix: ChoixGrille }
  /** Refusé en « Déjà complété » : les préalables manquants. */
  | { accepte: false; raison: 'prealables'; prealables: Exigence[] }
  /** Refusé en « À faire en échange » : jamais admissible au contrat d'études. */
  | { accepte: false; raison: 'jamais-au-contrat' };

/**
 * Un clic sur `sigle` dans `mode` : décoche s'il y est déjà coché ; sinon le coche dans `mode` (en le retirant de
 * l'autre mode). En « Déjà complété », refusé tant qu'un préalable manque ; en « À faire en échange », refusé pour un
 * cours exclu du contrat d'études.
 */
export function basculer(grille: GrilleAffichee, choix: ChoixGrille, sigle: string, mode: Mode): ResultatBascule {
  const sans: ChoixGrille = {
    ...choix,
    dejaCompletes: choix.dejaCompletes.filter((s) => s !== sigle),
    aFaireEnEchange: choix.aFaireEnEchange.filter((s) => s !== sigle),
  };
  if (modeDe(sigle, choix) === mode) return { accepte: true, choix: sans };

  const cours = grille.cours.find((c) => c.sigle === sigle);
  if (mode === 'complete') {
    const manquants = cours ? exigencesManquantes(grille, cours, 'complete', sans).filter((m) => m.genre === 'prealable') : [];
    if (manquants.length > 0) return { accepte: false, raison: 'prealables', prealables: manquants.map((m) => m.exigence) };
    return { accepte: true, choix: { ...sans, dejaCompletes: [...sans.dejaCompletes, sigle] } };
  }
  if (cours && jamaisAuContrat(cours)) return { accepte: false, raison: 'jamais-au-contrat' };
  return { accepte: true, choix: { ...sans, aFaireEnEchange: [...sans.aFaireEnEchange, sigle] } };
}

/** Le résultat d'un clic sur un trimestre : les cours cochés (ou décochés), et ceux qui ne peuvent pas l'être. */
export interface BasculeTrimestre {
  choix: ChoixGrille;
  coche: boolean;
  sigles: string[];
  /** Les préalables cochés avec eux, sans avoir été demandés. */
  ajoutes: string[];
  refuses: string[];
}

/** Ce que « Déjà complété » donne ; `manque` : les crédits qui empêchent le premier cours refusé. */
export interface Completes extends BasculeTrimestre {
  manque: { sigle: string; credits: number; actuels: number } | null;
}

const ORDRE = { automne: 0, hiver: 1, ete: 2 } as const;
const quand = ({ position }: CoursAffiche): number => position.annee * 3 + ORDRE[position.trimestre];

/** Ces cours et tout ce qu'il faut avoir réussi avant : leurs préalables, les préalables de ceux-ci, et les corequis d'un trimestre passé. */
function avecPrealables(grille: GrilleAffichee, choix: ChoixGrille, sigles: readonly string[]): string[] {
  const parSigle = new Map(grille.cours.map((c) => [c.sigle, c]));
  const pris = new Set<string>();
  const visiter = (sigle: string): void => {
    const cours = parSigle.get(sigle);
    if (!cours || pris.has(sigle)) return;
    pris.add(sigle);
    const avant = cours.corequis.filter((e) => e.type === 'cours' && e.sigles.some((s) => parSigle.has(s) && quand(parSigle.get(s)!) < quand(cours)));
    for (const e of [...cours.prealables, ...avant]) {
      if (e.type !== 'cours' || e.sigles.some((s) => pris.has(s) || choix.dejaCompletes.includes(s))) continue;
      const premier = e.sigles.find((s) => parSigle.has(s));
      if (premier) visiter(premier);
    }
  };
  sigles.forEach(visiter);
  return [...pris];
}

/** Coche ces cours dans `mode`, un par un ; un refusé est retenté après les autres : son préalable est peut-être parmi eux. */
function appliquer(grille: GrilleAffichee, depart: ChoixGrille, liste: readonly string[], mode: Mode): { choix: ChoixGrille; sigles: string[]; refuses: string[] } {
  let choix = depart;
  const sigles: string[] = [];
  const reste = new Set(liste);
  for (let avant = -1; reste.size > 0 && reste.size !== avant; ) {
    avant = reste.size;
    for (const s of reste) {
      const r = basculer(grille, choix, s, mode);
      if (!r.accepte) continue;
      choix = r.choix;
      sigles.push(s);
      reste.delete(s);
    }
  }
  return { choix, sigles, refuses: [...reste] };
}

/**
 * Coche des cours « Déjà complété », et leurs préalables avec eux. Seuls des crédits peuvent encore manquer : un cours qui en demande
 * trop est refusé, sans cocher ses préalables pour rien.
 */
export function completer(grille: GrilleAffichee, choix: ChoixGrille, voulus: readonly string[]): Completes {
  let demandes = voulus.filter((s) => modeDe(s, choix) !== 'complete');
  const refuses: string[] = [];
  let manque: Completes['manque'] = null;
  for (;;) {
    const aFaire = avecPrealables(grille, choix, demandes).filter((s) => modeDe(s, choix) !== 'complete');
    const r = appliquer(grille, choix, aFaire, 'complete');
    const non = demandes.filter((s) => r.refuses.includes(s));
    if (non.length === 0) {
      return { choix: r.choix, coche: true, sigles: demandes, ajoutes: r.sigles.filter((s) => !demandes.includes(s)), refuses, manque };
    }
    const bloque = grille.cours.find((c) => r.refuses.includes(c.sigle) && c.prealables.some((e) => e.type === 'credits'));
    const credits = Math.max(0, ...(bloque?.prealables ?? []).map((e) => (e.type === 'credits' ? e.credits : 0)));
    if (bloque) manque ??= { sigle: bloque.sigle, credits, actuels: totalCredits(grille, r.choix, 'complete') };
    refuses.push(...non);
    demandes = demandes.filter((s) => !non.includes(s));
  }
}

/**
 * Coche tous les cours d'un trimestre dans `mode` (« Déjà complété » coche aussi leurs préalables) ; s'ils le sont déjà tous, les
 * décoche.
 */
export function basculerTrimestre(grille: GrilleAffichee, choix: ChoixGrille, sigles: readonly string[], mode: Mode): BasculeTrimestre {
  const admis = sigles.filter((s) => mode === 'complete' || !grille.cours.some((c) => c.sigle === s && jamaisAuContrat(c)));
  const aCocher = admis.filter((s) => modeDe(s, choix) !== mode);
  const r: BasculeTrimestre =
    mode === 'complete' ? completer(grille, choix, aCocher) : { ...appliquer(grille, choix, aCocher, mode), coche: true, ajoutes: [] };
  if (r.sigles.length > 0 || admis.length === 0) return r;
  // Rien de plus à cocher : le clic décoche ce qui l'était.
  const coches = admis.filter((s) => modeDe(s, choix) === mode);
  return coches.length > 0 ? { ...appliquer(grille, choix, coches, mode), coche: false, ajoutes: [] } : r;
}

/** Un cours coché dont des exigences ne sont pas respectées. */
export interface Avertissement {
  cours: CoursAffiche;
  mode: Mode;
  manquantes: ExigenceManquante[];
}

/** Les avertissements de tous les cours cochés (recalculés à chaque changement), dans l'ordre de la grille. */
export function avertissements(grille: GrilleAffichee, choix: ChoixGrille): Avertissement[] {
  const resultat: Avertissement[] = [];
  for (const cours of grille.cours) {
    const mode = modeDe(cours.sigle, choix);
    if (!mode) continue;
    const manquantes = exigencesManquantes(grille, cours, mode, choix);
    if (manquantes.length > 0) resultat.push({ cours, mode, manquantes });
  }
  return resultat;
}

/**
 * Les choix limités aux sigles de la grille (une grille mise à jour peut avoir perdu un cours), sans les cours exclus du
 * contrat d'études en échange (un choix gardé d'avant cette règle).
 */
export function choixDansLaGrille(grille: GrilleAffichee, choix: ChoixGrille): ChoixGrille {
  // Un cours choisi pour une case reste coché même si la liste des cours au choix n'a pas pu être lue.
  const sigles = new Set([...grille.cours.map((c) => c.sigle), ...Object.values(choix.auChoix ?? {}).flat()]);
  const exclus = new Set(grille.cours.filter(jamaisAuContrat).map((c) => c.sigle));
  return {
    ...choix,
    dejaCompletes: choix.dejaCompletes.filter((s) => sigles.has(s)),
    aFaireEnEchange: choix.aFaireEnEchange.filter((s) => sigles.has(s) && !exclus.has(s)),
  };
}
