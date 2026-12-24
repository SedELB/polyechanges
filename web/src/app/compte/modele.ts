import { DEPOTS, type IdTrimestre, type PeriodeDepot, prochainDepot, TRIMESTRES } from '@shared/mvp';
import { type Demande, lireDemande } from '../demande/demande';
import { type ChoixGrille, cleDe, type EtatParcours, lireChoix, lireProfil, lireRetenus, type Profil, type Retenus, universitesDe } from '../parcours/parcours';

/** Poly : « sélectionner et mettre en ordre de préférence trois choix de destinations ». */
export const MAX_CHOIX = 3;
/** Autant que les règles de la base en acceptent (`firestore.rules`). */
export const MAX_DEMANDES = 10;

export type Avancement = 'preparation' | 'deposee' | 'place' | 'refusee' | 'approuvee';
const AVANCEMENTS: readonly string[] = ['preparation', 'deposee', 'place', 'refusee', 'approuvee'] satisfies Avancement[];

type Coordonnees = Pick<Demande, 'nom' | 'prenom' | 'matricule' | 'courriel' | 'sigleProgramme'>;

/** Ce qui sert à toutes les demandes d'un étudiant. */
export interface CompteGarde {
  profil: Profil;
  coordonnees: Coordonnees;
  /** Les cours déjà faits, par grille. */
  faits: Record<string, ChoixGrille>;
  modifieLe: number;
}

/** Ce qu'une demande a de propre dans le parcours. */
export interface PlanGarde {
  /** Les cours à faire en échange, par grille. */
  choix: Record<string, ChoixGrille>;
  universite: string | null;
  retenus: Record<string, Retenus>;
  natures: Demande['natures'];
  credits: Demande['credits'];
}

/** Un dépôt à Poly : un trimestre et jusqu'à trois destinations en ordre. */
export interface DemandeGardee {
  trimestre: IdTrimestre;
  choix: string[];
  etape: Avancement;
  /** La destination où l'étudiant a une place. */
  prise: string | null;
  /** AAAA-MM-JJ, le jour où il a dit l'avoir déposée. */
  deposeLe: string | null;
  plan: PlanGarde;
  creeLe: number;
  modifieLe: number;
}

/* Séparer et recoller ---------------------------------------------------------------------------------------- */

type Cases = Record<string, string[]>;
/** Garde les cours voulus à leur place dans leur case ; une case sans cours disparaît. */
const garder = (cases: Cases | undefined, veut: (sigle: string) => boolean): Cases =>
  Object.fromEntries(Object.entries(cases ?? {}).map(([c, l]) => [c, l.map((s) => (s && veut(s) ? s : ''))] as const).filter(([, l]) => l.some(Boolean)));

const avecCases = (choix: ChoixGrille, auChoix: Cases, orientation: string | null | undefined): ChoixGrille =>
  Object.keys(auChoix).length > 0 || orientation ? { ...choix, auChoix, orientation: orientation ?? null } : choix;

/** Sépare le parcours : ce qui vaut pour toutes les demandes, et ce qui est à celle-ci. */
export function separer({ profil, choix, universite, retenus, demande }: EtatParcours): {
  compte: Omit<CompteGarde, 'modifieLe'>;
  plan: PlanGarde;
  trimestre: IdTrimestre;
} {
  const faits: Record<string, ChoixGrille> = {};
  const enEchange: Record<string, ChoixGrille> = {};
  for (const [cle, c] of Object.entries(choix)) {
    const fait = new Set(c.dejaCompletes);
    const casesFaites = garder(c.auChoix, (s) => fait.has(s));
    const autres = garder(c.auChoix, (s) => !fait.has(s));
    if (fait.size > 0) faits[cle] = avecCases({ dejaCompletes: c.dejaCompletes, aFaireEnEchange: [] }, casesFaites, Object.keys(casesFaites).length > 0 ? c.orientation : null);
    if (c.aFaireEnEchange.length > 0 || Object.keys(autres).length > 0 || c.orientation)
      enEchange[cle] = avecCases({ dejaCompletes: [], aFaireEnEchange: c.aFaireEnEchange }, autres, c.orientation);
  }
  const { nom, prenom, matricule, courriel, sigleProgramme, natures, credits, trimestre } = demande;
  return {
    compte: { profil, coordonnees: { nom, prenom, matricule, courriel, sigleProgramme }, faits },
    plan: { choix: enEchange, universite, retenus: Object.fromEntries(Object.entries(retenus).filter(([, r]) => Object.keys(r).length > 0)), natures, credits },
    trimestre,
  };
}

/** Recolle un parcours. Un cours fait depuis n'est plus à faire en échange ; dans une case, un cours fait garde sa place. */
export function composer(compte: Pick<CompteGarde, 'profil' | 'coordonnees' | 'faits'>, { plan, trimestre }: Pick<DemandeGardee, 'plan' | 'trimestre'>): EtatParcours {
  const choix: Record<string, ChoixGrille> = {};
  for (const cle of new Set([...Object.keys(compte.faits), ...Object.keys(plan.choix)])) {
    const fait = compte.faits[cle];
    const ici = plan.choix[cle];
    const dejaCompletes = fait?.dejaCompletes ?? [];
    const cases: Cases = {};
    for (const c of new Set([...Object.keys(fait?.auChoix ?? {}), ...Object.keys(ici?.auChoix ?? {})])) {
      const mien = fait?.auChoix?.[c] ?? [];
      const sien = (ici?.auChoix?.[c] ?? []).map((s) => (dejaCompletes.includes(s) ? '' : s));
      cases[c] = Array.from({ length: Math.max(mien.length, sien.length) }, (_, i) => mien[i] || sien[i] || '');
    }
    choix[cle] = avecCases(
      { dejaCompletes, aFaireEnEchange: (ici?.aFaireEnEchange ?? []).filter((s) => !dejaCompletes.includes(s)) },
      cases,
      ici?.orientation ?? fait?.orientation,
    );
  }
  const { universite, retenus, natures, credits } = plan;
  return { profil: compte.profil, choix, universite, retenus, demande: { ...compte.coordonnees, trimestre, natures, credits } };
}

/** Le même texte pour deux valeurs égales, quel que soit l'ordre de leurs clés. */
export function empreinteDe(valeur: unknown): string {
  return JSON.stringify(valeur, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

/** Vrai si l'étudiant n'a encore rien choisi ni écrit. */
export function parcoursVide(etat: EtatParcours): boolean {
  const { compte, plan } = separer(etat);
  return (
    !etat.profil.programme && !plan.universite && [compte.faits, plan.choix, plan.retenus].every((o) => Object.keys(o).length === 0) && Object.values(compte.coordonnees).every((v) => v === '')
  );
}

/* Les demandes ------------------------------------------------------------------------------------------------ */

const PLAN_VIDE: PlanGarde = { choix: {}, universite: null, retenus: {}, natures: {}, credits: {} };

/** Les universités d'un plan où un cours est retenu, pour la grille du profil. */
export const essayees = (profil: Profil, plan: PlanGarde): string[] => universitesDe(cleDe(profil), plan.retenus);

/** Une demande faite du parcours tel qu'il est. */
export function demandeDe(etat: EtatParcours, maintenant: number): DemandeGardee {
  const { compte, plan, trimestre } = separer(etat);
  return { trimestre, choix: essayees(compte.profil, plan).slice(0, MAX_CHOIX), etape: 'preparation', prise: null, deposeLe: null, plan, creeLe: maintenant, modifieLe: maintenant };
}

/** Une demande sans cours en échange, pour le premier trimestre qui n'en a pas encore. */
export function nouvelleDemande(existantes: readonly DemandeGardee[], maintenant: number): DemandeGardee {
  const libre = TRIMESTRES.find((t) => !existantes.some((d) => d.trimestre === t.id)) ?? TRIMESTRES[0];
  return { trimestre: libre.id, choix: [], etape: 'preparation', prise: null, deposeLe: null, plan: PLAN_VIDE, creeLe: maintenant, modifieLe: maintenant };
}

/** Le premier numéro libre, ou `null` s'il y a déjà toutes les demandes permises. */
export function numeroLibre(demandes: Record<string, unknown>): string | null {
  for (let n = 1; n <= MAX_DEMANDES; n++) if (!(n in demandes)) return String(n);
  return null;
}

/** Ajoute aux choix les universités où un cours vient d'être retenu, tant qu'il y a de la place. */
export function ajouterChoix(choix: readonly string[], nouvelles: readonly string[]): string[] {
  return [...choix, ...nouvelles.filter((u) => !choix.includes(u))].slice(0, Math.max(MAX_CHOIX, choix.length));
}

/** « Automne 2027 », puis « Automne 2027 (2) » pour une deuxième demande du même trimestre. */
export function titres(demandes: Record<string, DemandeGardee>): Map<string, string> {
  const vus = new Map<string, number>();
  return new Map(
    enOrdre(demandes).map(([id, d]) => {
      const libelle = TRIMESTRES.find((t) => t.id === d.trimestre)?.libelle ?? d.trimestre;
      const n = (vus.get(libelle) ?? 0) + 1;
      vus.set(libelle, n);
      return [id, n > 1 ? `${libelle} (${n})` : libelle];
    }),
  );
}

/** Les demandes, de la plus ancienne à la plus récente. */
export const enOrdre = (demandes: Record<string, DemandeGardee>): [string, DemandeGardee][] =>
  Object.entries(demandes).sort(([a, x], [b, y]) => x.creeLe - y.creeLe || Number(a) - Number(b));

/** La période de dépôt d'une demande : la prochaine, ou celle où elle a été déposée ; `null` si elles sont passées. */
export function periodeDe({ trimestre, deposeLe }: Pick<DemandeGardee, 'trimestre' | 'deposeLe'>, jour: string): PeriodeDepot | null {
  if (!deposeLe) return prochainDepot(trimestre, jour);
  const siennes = DEPOTS.filter((d) => d.trimestres.includes(trimestre));
  return siennes.filter((d) => d.du <= deposeLe).at(-1) ?? siennes[0] ?? null;
}

/* La base ------------------------------------------------------------------------------------------------------ */

const texte = (v: unknown): string => (typeof v === 'string' ? v : '');
const nombre = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function json(v: unknown): Record<string, unknown> {
  try {
    const o: unknown = JSON.parse(texte(v));
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Un compte comme la base le garde : des champs simples, et le détail des grilles en JSON. */
export const compteVersBase = ({ profil, coordonnees, faits, modifieLe }: CompteGarde) => ({ ...coordonnees, ...profil, faits: JSON.stringify(faits), modifieLe });
export const demandeVersBase = ({ plan, ...suivi }: DemandeGardee) => ({ ...suivi, plan: JSON.stringify(plan) });

/** Relit un compte de la base ; `null` s'il n'existe pas. */
export function lireCompte(brut: unknown): CompteGarde | null {
  if (!brut || typeof brut !== 'object') return null;
  const o = brut as Record<string, unknown>;
  const { nom, prenom, matricule, courriel, sigleProgramme } = lireDemande(o);
  return { profil: lireProfil(o), coordonnees: { nom, prenom, matricule, courriel, sigleProgramme }, faits: lireChoix(json(o['faits'])), modifieLe: nombre(o['modifieLe']) };
}

export function lireDemandeGardee(brut: unknown): DemandeGardee | null {
  if (!brut || typeof brut !== 'object') return null;
  const o = brut as Record<string, unknown>;
  const plan = json(o['plan']);
  const { trimestre, natures, credits } = lireDemande({ ...plan, trimestre: o['trimestre'] });
  const choix = Array.isArray(o['choix']) ? [...new Set(o['choix'].filter((c): c is string => typeof c === 'string'))].slice(0, MAX_CHOIX) : [];
  const etape = AVANCEMENTS.includes(texte(o['etape'])) ? (o['etape'] as Avancement) : 'preparation';
  return {
    trimestre,
    choix,
    etape,
    prise: texte(o['prise']) || null,
    deposeLe: /^\d{4}-\d\d-\d\d$/.test(texte(o['deposeLe'])) ? texte(o['deposeLe']) : null,
    plan: { choix: lireChoix(plan['choix']), universite: texte(plan['universite']) || null, retenus: lireRetenus(plan['retenus']), natures, credits },
    creeLe: nombre(o['creeLe']),
    modifieLe: nombre(o['modifieLe']),
  };
}
