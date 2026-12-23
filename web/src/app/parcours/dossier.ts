import { computed, Injectable, inject, signal } from '@angular/core';
import type { Correspondance, CoursHote } from '@shared/mvp';
import { donneesDe, type Lecture, lecture } from '../commun/lecture';
import { DonneesService } from '../donnees/donnees';
import { casesDe, type CoursAffiche, type GrilleAffichee, grilleAvecChoix } from '../grille/auChoix';
import { choixDansLaGrille, totalCredits } from '../grille/regles';
import { CHOIX_VIDE, ParcoursService } from './parcours';

/** Un cours « À faire en échange », avec le cours d'accueil retenu s'il y en a un. */
export interface LigneBilan {
  cours: CoursAffiche;
  retenu: { paire: Correspondance; hote: CoursHote | null } | null;
}

/** Nom français d'un pays (code ISO alpha-2), par le navigateur ; le code lui-même si le nom manque. */
export function nomPays(code: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Le dossier de l'étudiant : ses choix (`ParcoursService`) réunis aux données qu'ils désignent. Tous les écrans et le
 * fil d'Ariane lisent ici, donc disent la même chose.
 */
@Injectable({ providedIn: 'root' })
export class DossierService {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);

  readonly lectureProgrammes = lecture(
    () => 'programmes',
    () => this.donnees.programmes(),
  );
  readonly programmes = computed(() => donneesDe(this.lectureProgrammes()) ?? []);
  /** Le programme choisi, s'il existe et qu'il est actif. */
  readonly programme = computed(
    () => this.programmes().find((p) => p.code === this.parcours.profil().programme && p.statut === 'actif') ?? null,
  );

  readonly lectureCohortes = lecture(
    () => this.programme()?.code ?? null,
    (code) => this.donnees.cohortes(code),
  );
  readonly cohortes = computed(() => donneesDe(this.lectureCohortes()) ?? []);
  readonly cohorte = computed(() => this.cohortes().find((c) => c.id === this.parcours.profil().cohorte) ?? null);
  readonly concentration = computed(
    () => this.cohorte()?.concentrations.find((c) => c.id === this.parcours.profil().concentration) ?? null,
  );

  private readonly lectureOfficielle = lecture(
    () => this.parcours.cleGrille(),
    () => {
      const { programme, cohorte, concentration } = this.parcours.profil();
      return this.donnees.grille(programme ?? '', cohorte ?? '', concentration ?? '');
    },
  );
  /** Vrai si au moins une case de la grille a reçu un cours. */
  private readonly casesRemplies = computed(() => Object.values(this.parcours.choix().auChoix ?? {}).some((l) => l.length > 0));
  private readonly optionsDemandees = signal(false);
  /** Les cours au choix du programme : lus à l'ouverture d'une case, ou s'il y en a déjà de choisis. */
  readonly lectureOptions = lecture(
    () => (this.optionsDemandees() || this.casesRemplies() ? this.parcours.profil().programme : null),
    (programme) => this.donnees.options(programme),
  );
  readonly options = computed(() => donneesDe(this.lectureOptions()));
  /** Les cases à remplir ; vide tant que les cours au choix ne sont pas lus. */
  readonly cases = computed(() => {
    const g = donneesDe(this.lectureOfficielle());
    const o = this.options();
    return g && o ? casesDe(g, o) : [];
  });

  /** La grille n'est prête qu'avec les cours choisis pour ses cases. */
  readonly lectureGrille: Lecture<unknown> = Object.assign(
    computed(() => (this.casesRemplies() && this.lectureOptions() === null ? null : this.lectureOfficielle())),
    { recharger: () => this.lectureOfficielle.recharger() },
  );
  /** La grille officielle et les cours choisis pour ses cases ; sans la liste des cours au choix, la grille officielle. */
  readonly grille = computed<GrilleAffichee | null>(() => {
    if (this.lectureGrille() === null) return null;
    const g = donneesDe(this.lectureOfficielle());
    const o = this.options();
    return g && o && this.casesRemplies() ? grilleAvecChoix(g, o, this.parcours.choix()) : g;
  });
  readonly parSigle = computed(() => new Map((this.grille()?.cours ?? []).map((c) => [c.sigle, c])));
  /** Les cours cochés, limités à ceux de la grille. */
  readonly choix = computed(() => {
    const g = this.grille();
    return g ? choixDansLaGrille(g, this.parcours.choix()) : CHOIX_VIDE;
  });
  /** Les cours « À faire en échange », dans l'ordre de la grille. */
  readonly enEchange = computed(() => (this.grille()?.cours ?? []).filter((c) => this.choix().aFaireEnEchange.includes(c.sigle)));
  readonly creditsEchange = computed(() => {
    const g = this.grille();
    return g ? totalCredits(g, this.choix(), 'echange') : 0;
  });
  readonly creditsCompletes = computed(() => {
    const g = this.grille();
    return g ? totalCredits(g, this.choix(), 'complete') : 0;
  });

  /** Vrai dès qu'un écran montre les universités : l'accueil, le profil et la grille ne les téléchargent pas. */
  private readonly universitesDemandees = signal(false);
  private readonly cleUniversites = computed(() => (this.universitesDemandees() || this.parcours.universite() ? 'universites' : null));
  readonly lectureUniversites = lecture(
    this.cleUniversites,
    () => this.donnees.universites(),
  );
  readonly universites = computed(() => donneesDe(this.lectureUniversites()) ?? []);
  readonly universite = computed(() => this.universites().find((u) => u.id === this.parcours.universite()) ?? null);

  private readonly lectureCouverture = lecture(
    () => (this.universitesDemandees() ? 'couverture' : null),
    () => this.donnees.couverture(),
  );
  /**
   * Par université aux cours lus : ceux de tes cours qui y ont un équivalent. « Tes cours » : ceux de ta grille qui ne
   * sont pas faits ; sans profil, tous les cours de Poly.
   */
  readonly equivalentsParUniversite = computed(() => {
    const grille = this.grille() && this.parSigle();
    const faits = this.choix().dejaCompletes;
    const couverture = Object.entries(donneesDe(this.lectureCouverture()) ?? {});
    return new Map(
      couverture.filter(([, c]) => c.cours > 0).map(([id, c]) => [id, c.sigles.filter((s) => !grille || (grille.has(s) && !faits.includes(s)))]),
    );
  });
  /** L'université où le plus de cours « À faire en échange » ont un équivalent, si elle fait mieux que la choisie. */
  readonly mieuxAilleurs = computed(() => {
    const choisie = this.parcours.universite();
    const voulus = this.enEchange().map((c) => c.sigle);
    const parUniversite = this.equivalentsParUniversite();
    const nombre = (id: string) => (parUniversite.get(id) ?? []).filter((s) => voulus.includes(s)).length;
    if (!choisie || !parUniversite.has(choisie)) return null;
    const [mieux] = this.universites()
      .map((u) => ({ id: u.id, nom: u.nom, nombre: nombre(u.id), tous: parUniversite.get(u.id)?.length ?? 0 }))
      .sort((a, b) => b.nombre - a.nombre || b.tous - a.tous || a.nom.localeCompare(b.nom, 'fr'));
    const ici = nombre(choisie);
    return mieux && mieux.nombre > ici ? { ...mieux, ici, voulus: voulus.length, adresse: `${choisie},${mieux.id}` } : null;
  });
  /** Tous les cours de Poly, au choix compris, qui ont un équivalent dans une université. */
  readonly siglesCouverts = (id: string): readonly string[] => donneesDe(this.lectureCouverture())?.[id]?.sigles ?? [];
  /** Pourquoi les cours d'une université ne sont pas lus ; `null` si on ne le sait pas. */
  readonly raisonNonLue = (id: string): string | null => donneesDe(this.lectureCouverture())?.[id]?.raison ?? null;

  readonly lectureCoursHotes = lecture(
    () => this.parcours.universite(),
    (id) => this.donnees.coursHotes(id),
  );
  readonly coursHotes = computed(() => new Map((donneesDe(this.lectureCoursHotes())?.cours ?? []).map((c) => [c.id, c])));
  private readonly auChoixDemandes = signal(false);
  private readonly avecAuChoix = computed(() => this.auChoixDemandes() || this.casesRemplies());
  /** Les correspondances des cours de la grille, et celles des cours au choix s'il y en a de choisis ou si un écran les demande. */
  readonly lectureCorrespondances = lecture(
    // Un changement de clé relit : le fichier des cours au choix ne s'ajoute que s'ils servent.
    () => this.parcours.universite() && `${this.parcours.universite()}${this.avecAuChoix() ? '+choix' : ''}`,
    () => this.donnees.toutesCorrespondances(this.parcours.universite() ?? '', this.avecAuChoix()),
  );
  readonly correspondances = computed(() => donneesDe(this.lectureCorrespondances()));

  /** À appeler à l'ouverture d'une case à remplir. */
  demanderOptions(): void {
    this.optionsDemandees.set(true);
  }

  /** À appeler par l'écran des cours au choix faisables à l'université. */
  demanderCorrespondancesAuChoix(): void {
    this.auChoixDemandes.set(true);
  }

  /** À appeler par un écran qui montre d'autres universités que la choisie. */
  demanderUniversites(): void {
    this.universitesDemandees.set(true);
  }

  /** Chaque cours en échange et ce qui est retenu pour lui. */
  readonly lignes = computed<LigneBilan[]>(() => {
    const retenus = this.parcours.retenus();
    const paires = this.correspondances() ?? [];
    return this.enEchange().map((cours) => {
      const paire = paires.find((p) => p.sigle === cours.sigle && p.coursHote === retenus[cours.sigle]);
      return { cours, retenu: paire ? { paire, hote: this.coursHotes().get(paire.coursHote) ?? null } : null };
    });
  });
  readonly nombreRetenus = computed(() => this.lignes().filter((l) => l.retenu).length);

  /** Les étapes déjà faites, par chemin. */
  readonly faites = computed<ReadonlySet<string>>(() => {
    const faites = new Set<string>();
    if (this.parcours.cleGrille()) faites.add('profil');
    if (this.parcours.choix().aFaireEnEchange.length > 0) faites.add('grille');
    if (this.parcours.universite()) faites.add('universite');
    if (Object.keys(this.parcours.retenus()).length > 0) faites.add('correspondance');
    return faites;
  });
}
