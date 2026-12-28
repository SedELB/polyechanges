import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, signal } from '@angular/core';
import { type Demande, DEMANDE_VIDE, lireDemande } from '../demande/demande';
import type { Plan } from '../demande/partage';

/** Le profil choisi à l'étape 1 ; chaque champ vaut `null` tant qu'il n'est pas choisi. */
export interface Profil {
  programme: string | null;
  cohorte: string | null;
  concentration: string | null;
}

/** Les deux modes de la grille. */
export type Mode = 'complete' | 'echange';

/** Les cours cochés d'une grille, par mode (sigles), et ceux choisis pour remplir ses cases. */
export interface ChoixGrille {
  dejaCompletes: string[];
  aFaireEnEchange: string[];
  /** Case (`cleCase`) → sigles. */
  auChoix?: Record<string, string[]>;
  /** L'orientation commencée : une seule à la fois. */
  orientation?: string | null;
}

/** Cours d'accueil retenu pour chaque cours de Poly (sigle → `CoursHote.id`), pour une grille et une université. */
export type Retenus = Record<string, string>;

/** Tout ce que l'étudiant a choisi : de quoi revenir en arrière après un changement. */
export interface EtatParcours {
  profil: Profil;
  choix: Record<string, ChoixGrille>;
  universite: string | null;
  retenus: Record<string, Retenus>;
  demande: Demande;
}

/** Clés localStorage (cahier : profil, choix de la grille et université choisie gardés entre deux visites). */
export const CLE_PROFIL = 'polyechanges.profil';
export const CLE_CHOIX = 'polyechanges.choix';
export const CLE_UNIVERSITE = 'polyechanges.universite';
export const CLE_RETENUS = 'polyechanges.retenus';
/** Coordonnées et réponses du dossier : dans ce navigateur seulement. */
export const CLE_DEMANDE = 'polyechanges.demande';

export const PROFIL_VIDE: Profil = { programme: null, cohorte: null, concentration: null };
export const CHOIX_VIDE: ChoixGrille = { dejaCompletes: [], aFaireEnEchange: [] };
const RETENUS_VIDES: Retenus = {};

/** « Orientations thématiques », « Axes de spécialité »… : le site ne les propose plus. */
export const concentrationRetiree = (id: string): boolean => id.startsWith('orientations-');

/** Cours retirés des grilles parce qu'ils en doublent un autre : un choix gardé d'avant suit l'autre cours. */
const REMPLACES: Readonly<Record<string, string>> = { LOG8371E: 'LOG8371' };
export const aJour = (sigle: string): string => REMPLACES[sigle] ?? sigle;

const texteOuNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const sigles = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

/** Clé de la grille d'un profil (`programme/cohorte/concentration`), `null` s'il est incomplet. */
export const cleDe = ({ programme, cohorte, concentration }: Profil): string | null =>
  programme && cohorte && concentration ? `${programme}/${cohorte}/${concentration}` : null;

/** Les universités où au moins un cours est retenu pour une grille. */
export function universitesDe(cleGrille: string | null, retenus: Record<string, Retenus>): string[] {
  const debut = `${cleGrille}/`;
  return Object.entries(retenus).flatMap(([cle, r]) => (cle.startsWith(debut) && Object.keys(r).length > 0 ? [cle.slice(debut.length)] : []));
}

/* Relire des choix gardés (dans le navigateur ou dans le compte) : ce qui est illisible est ignoré. */

export function lireProfil(brut: unknown): Profil {
  if (!brut || typeof brut !== 'object') return PROFIL_VIDE;
  const o = brut as Record<string, unknown>;
  const concentration = texteOuNull(o['concentration']);
  return {
    programme: texteOuNull(o['programme']),
    cohorte: texteOuNull(o['cohorte']),
    concentration: concentration && concentrationRetiree(concentration) ? null : concentration,
  };
}

export function lireChoix(brut: unknown): Record<string, ChoixGrille> {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
  const resultat: Record<string, ChoixGrille> = {};
  for (const [cle, valeur] of Object.entries(brut as Record<string, unknown>)) {
    if (!valeur || typeof valeur !== 'object') continue;
    const v = valeur as Record<string, unknown>;
    const auChoix = v['auChoix'];
    const dejaCompletes = [...new Set(sigles(v['dejaCompletes']).map(aJour))];
    resultat[cle] = {
      dejaCompletes,
      aFaireEnEchange: [...new Set(sigles(v['aFaireEnEchange']).map(aJour))].filter((s) => !dejaCompletes.includes(s)),
      ...(!!auChoix && typeof auChoix === 'object' && {
        auChoix: Object.fromEntries(Object.entries(auChoix).map(([c, l]) => [c, sigles(l)])),
        orientation: texteOuNull(v['orientation']),
      }),
    };
  }
  return resultat;
}

export function lireRetenus(brut: unknown): Record<string, Retenus> {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
  const resultat: Record<string, Retenus> = {};
  for (const [cle, valeur] of Object.entries(brut as Record<string, unknown>)) {
    if (!valeur || typeof valeur !== 'object') continue;
    const retenus = Object.entries(valeur).filter((e): e is [string, string] => typeof e[1] === 'string');
    // Le choix fait pour le cours gardé l'emporte sur celui de son double.
    resultat[cle] = { ...Object.fromEntries(retenus.map(([s, hote]) => [aJour(s), hote])), ...Object.fromEntries(retenus.filter(([s]) => aJour(s) === s)) };
  }
  return resultat;
}

/**
 * Le parcours de l'étudiant : profil, cours cochés (une liste par grille), université choisie pour la correspondance et
 * cours retenus (par grille et par université). Chaque changement est gardé en localStorage ; une valeur illisible est ignorée.
 */
@Injectable({ providedIn: 'root' })
export class ParcoursService {
  private readonly stockage = inject(DOCUMENT).defaultView?.localStorage ?? null;

  private readonly profilEtat = signal<Profil>(lireProfil(this.lireJson(CLE_PROFIL)));
  private readonly choixEtat = signal<Record<string, ChoixGrille>>(lireChoix(this.lireJson(CLE_CHOIX)));
  private readonly universiteEtat = signal<string | null>(texteOuNull(this.lire(CLE_UNIVERSITE)));

  private readonly retenusEtat = signal<Record<string, Retenus>>(lireRetenus(this.lireJson(CLE_RETENUS)));

  private readonly demandeEtat = signal<Demande>(lireDemande(this.lireJson(CLE_DEMANDE)));

  readonly profil = this.profilEtat.asReadonly();
  readonly universite = this.universiteEtat.asReadonly();
  readonly demande = this.demandeEtat.asReadonly();

  /** Clé de la grille du profil (`programme/cohorte/concentration`), `null` si le profil est incomplet. */
  readonly cleGrille = computed(() => cleDe(this.profilEtat()));

  /** Les cours cochés dans la grille du profil. */
  readonly choix = computed<ChoixGrille>(() => {
    const cle = this.cleGrille();
    return (cle && this.choixEtat()[cle]) || CHOIX_VIDE;
  });

  private readonly cleRetenus = computed(() => {
    const grille = this.cleGrille();
    const universite = this.universiteEtat();
    return grille && universite ? `${grille}/${universite}` : null;
  });

  /** Les cours retenus pour la grille et l'université choisies. */
  readonly retenus = computed<Retenus>(() => {
    const cle = this.cleRetenus();
    return (cle && this.retenusEtat()[cle]) || RETENUS_VIDES;
  });

  /** Les universités où au moins un cours est retenu pour cette grille : un contrat d'études chacune. */
  readonly universitesRetenues = computed(() => universitesDe(this.cleGrille(), this.retenusEtat()));

  /** Toutes les universités choisies pour cette grille, dans l'ordre, même sans cours retenu. */
  readonly universitesChoisies = computed(() => {
    const debut = `${this.cleGrille()}/`;
    return Object.keys(this.retenusEtat()).flatMap((cle) => (cle.startsWith(debut) ? [cle.slice(debut.length)] : []));
  });

  /** Photo des choix, à redonner à `restaurer` pour annuler ce qui a suivi. */
  photo(): EtatParcours {
    return { profil: this.profilEtat(), choix: this.choixEtat(), universite: this.universiteEtat(), retenus: this.retenusEtat(), demande: this.demandeEtat() };
  }

  restaurer(e: EtatParcours): void {
    this.majProfil(e.profil);
    this.choixEtat.set(e.choix);
    this.ecrire(CLE_CHOIX, JSON.stringify(e.choix));
    this.choisirUniversite(e.universite);
    this.retenusEtat.set(e.retenus);
    this.ecrire(CLE_RETENUS, JSON.stringify(e.retenus));
    this.demandeEtat.set(e.demande);
    this.ecrire(CLE_DEMANDE, e.demande === DEMANDE_VIDE ? null : JSON.stringify(e.demande));
  }

  /** Efface tous les choix gardés. */
  recommencer(): void {
    this.restaurer({ profil: PROFIL_VIDE, choix: {}, universite: null, retenus: {}, demande: DEMANDE_VIDE });
  }

  /** Change une ou plusieurs réponses du dossier. */
  majDemande(champs: Partial<Demande>): void {
    this.demandeEtat.update((d) => ({ ...d, ...champs }));
    this.ecrire(CLE_DEMANDE, JSON.stringify(this.demandeEtat()));
  }

  /**
   * Ouvre un plan reçu par lien. Il remplace les cours en échange de sa grille et les cours retenus de son université ; les
   * cours déjà complétés, les autres grilles, les autres universités et les coordonnées restent.
   */
  ouvrirPlan(plan: Plan): void {
    const { programme, cohorte, concentration } = plan.profil;
    const cle = `${programme}/${cohorte}/${concentration}`;
    const avant = this.choixEtat()[cle] ?? CHOIX_VIDE;
    const duPlan = new Set(plan.aFaireEnEchange);
    const cases = new Set([...Object.keys(plan.auChoix), ...Object.keys(avant.auChoix ?? {})]);
    const auChoix = Object.fromEntries(
      [...cases].map((c) => {
        const mien = (avant.auChoix?.[c] ?? []).map((s) => (duPlan.has(s) ? '' : s));
        const sien = plan.auChoix[c] ?? [];
        return [c, Array.from({ length: Math.max(mien.length, sien.length) }, (_, i) => sien[i] || mien[i] || '')];
      }),
    );
    const { demande } = this.photo();
    this.restaurer({
      profil: plan.profil,
      choix: {
        ...this.choixEtat(),
        [cle]: {
          dejaCompletes: avant.dejaCompletes.filter((s) => !duPlan.has(s)),
          aFaireEnEchange: plan.aFaireEnEchange,
          auChoix,
          orientation: plan.orientation ?? avant.orientation ?? null,
        },
      },
      universite: plan.universite,
      retenus: { ...this.retenusEtat(), [`${cle}/${plan.universite}`]: plan.retenus },
      demande,
    });
  }

  /** Retient un cours d'accueil pour un cours de Poly (un seul par cours), ou aucun (`null`). */
  retenir(sigle: string, coursHote: string | null): void {
    const cle = this.cleRetenus();
    if (!cle) return;
    this.retenusEtat.update((tous) => {
      const { [sigle]: _avant, ...autres } = tous[cle] ?? {};
      return { ...tous, [cle]: coursHote === null ? autres : { ...autres, [sigle]: coursHote } };
    });
    this.ecrire(CLE_RETENUS, JSON.stringify(this.retenusEtat()));
  }

  /** Change le programme ; la cohorte et la concentration repartent de zéro si le programme change. */
  choisirProgramme(programme: string | null): void {
    const p = this.profilEtat();
    if (p.programme === programme) return;
    this.majProfil({ programme, cohorte: null, concentration: null });
  }

  /** Change la cohorte ; la concentration repart de zéro si la cohorte change. */
  choisirCohorte(cohorte: string | null): void {
    const p = this.profilEtat();
    if (p.cohorte === cohorte) return;
    this.majProfil({ ...p, cohorte, concentration: null });
  }

  choisirConcentration(concentration: string | null): void {
    this.majProfil({ ...this.profilEtat(), concentration });
  }

  /** Remplace les cours cochés de la grille du profil (sans effet si le profil est incomplet). */
  majChoix(choix: ChoixGrille): void {
    const cle = this.cleGrille();
    if (!cle) return;
    this.choixEtat.update((tous) => ({ ...tous, [cle]: choix }));
    this.ecrire(CLE_CHOIX, JSON.stringify(this.choixEtat()));
  }

  /** Choisit l'université de la correspondance, ou aucune (`null`). */
  choisirUniversite(id: string | null): void {
    this.universiteEtat.set(id);
    this.ecrire(CLE_UNIVERSITE, id);
  }

  /** Garde une université parmi les choix, avant même d'y retenir un cours. */
  garderUniversite(id: string): void {
    const cle = this.cleGrille() && `${this.cleGrille()}/${id}`;
    if (!cle || this.retenusEtat()[cle]) return;
    this.retenusEtat.update((tous) => ({ ...tous, [cle]: {} }));
    this.ecrire(CLE_RETENUS, JSON.stringify(this.retenusEtat()));
  }

  /** Met les universités choisies dans cet ordre, avec leurs cours retenus ; une nouvelle entre sans aucun. */
  ordonnerUniversites(ids: readonly string[]): void {
    const cles = this.cleGrille() ? ids.map((id) => `${this.cleGrille()}/${id}`) : [];
    if (cles.length === 0) return;
    const tous = this.retenusEtat();
    const autres = Object.entries(tous).filter(([cle]) => !cles.includes(cle));
    this.retenusEtat.set(Object.fromEntries([...cles.map((cle) => [cle, tous[cle] ?? {}] as const), ...autres]));
    this.ecrire(CLE_RETENUS, JSON.stringify(this.retenusEtat()));
  }

  /** Les cours retenus dans une autre université, pour la grille choisie. */
  retenusDe(id: string): Retenus {
    return this.retenusEtat()[`${this.cleGrille()}/${id}`] ?? RETENUS_VIDES;
  }

  /** Oublie les cours retenus d'une université, pour la grille choisie. */
  oublierUniversite(id: string): void {
    const { [`${this.cleGrille()}/${id}`]: _oubliee, ...autres } = this.retenusEtat();
    this.retenusEtat.set(autres);
    this.ecrire(CLE_RETENUS, JSON.stringify(autres));
  }

  private majProfil(profil: Profil): void {
    this.profilEtat.set(profil);
    this.ecrire(CLE_PROFIL, JSON.stringify(profil));
  }

  private lireJson(cle: string): unknown {
    const texte = this.lire(cle);
    if (texte === null) return null;
    try {
      return JSON.parse(texte);
    } catch {
      return null;
    }
  }

  private lire(cle: string): string | null {
    try {
      return this.stockage?.getItem(cle) ?? null;
    } catch {
      return null;
    }
  }

  private ecrire(cle: string, valeur: string | null): void {
    try {
      if (valeur === null) this.stockage?.removeItem(cle);
      else this.stockage?.setItem(cle, valeur);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le choix vaut pour cette visite seulement.
    }
  }
}
