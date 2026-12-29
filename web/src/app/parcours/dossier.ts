import { computed, Injectable, inject, signal } from '@angular/core';
import { CHARGE_ECHANGE, type Correspondance, type CoursHote, type CoursOffert, type FichierCoursHotes, type FichierCoursLibres } from '@shared/mvp';
import { donneesDe, ensemble, type Lecture, lecture } from '../commun/lecture';
import { languesOffertes } from '../correspondance/avis';
import { DonneesService } from '../donnees/donnees';
import { casesDe, type CoursAffiche, type GrilleAffichee, grilleAvecChoix } from '../grille/auChoix';
import { choixDansLaGrille, totalCredits } from '../grille/regles';
import { CHOIX_VIDE, concentrationRetiree, ParcoursService } from './parcours';

/** Un cours « À faire en échange », avec le cours d'accueil retenu s'il y en a un. */
export interface LigneBilan {
  cours: CoursAffiche;
  retenu: {
    /** `CoursHote.id`. */
    coursHote: string;
    /** `null` pour un cours libre : il n'a pas à ressembler à un cours de Poly. */
    paire: Correspondance | null;
    hote: CoursHote | null;
  } | null;
}

const CLASSIQUE = 'classique';

/** Un cours connu seulement par la liste officielle : ni description, ni comparaison. */
const hoteDe = ({ id, titre, credits, heures: [cours, laboratoire], superieur, lien, ...langues }: CoursOffert, source: FichierCoursLibres['source']): CoursHote => ({
  id,
  code: id,
  titre,
  credits,
  heures: cours || laboratoire ? `${cours} h de cours et ${laboratoire} h de laboratoire par semaine` : null,
  lienDescription: lien ?? null,
  niveau: superieur ? 'cycles-superieurs' : 'premier-cycle',
  ...((langues.anglais || langues.francais) && { langues: languesOffertes(langues) }),
  comparaison: 'description-absente',
  descriptionGenerale: false,
  source: lien ? { ...source, url: lien } : source,
});

/** Les cours d'une université par identifiant : ceux qui sont comparés, puis le reste de son offre si elle est lue. */
export function hotesDe(compares: FichierCoursHotes | null, offre: FichierCoursLibres | null): Map<string, CoursHote> {
  const hotes = new Map((compares?.cours ?? []).map((c) => [c.id, c]));
  for (const c of offre?.departements.flatMap((d) => d.cours) ?? []) if (!hotes.has(c.id)) hotes.set(c.id, hoteDe(c, offre!.source));
  return hotes;
}

/** Chaque cours en échange et ce qui est retenu pour lui dans une université, dont les cours sont lus ou non (`lus`). */
export function lignesDe(
  enEchange: readonly CoursAffiche[],
  retenus: Readonly<Record<string, string>>,
  paires: readonly Correspondance[],
  hotes: ReadonlyMap<string, CoursHote>,
  lus: boolean,
): LigneBilan[] {
  return enEchange.map((cours) => {
    const coursHote = retenus[cours.sigle];
    const paire = paires.find((p) => p.sigle === cours.sigle && p.coursHote === coursHote) ?? null;
    // Un cours d'accueil disparu des données n'est plus retenu.
    const valable = cours.libre ? !!coursHote && (!lus || hotes.has(coursHote)) : !!paire;
    return { cours, retenu: valable ? { coursHote, paire, hote: hotes.get(coursHote) ?? null } : null };
  });
}

/** Les crédits de Poly des cours qui ont un cours d'accueil retenu : la charge réelle de l'échange. */
export const creditsRetenus = (lignes: readonly LigneBilan[]): number => lignes.reduce((t, l) => (l.retenu ? t + (l.cours.credits ?? 0) : t), 0);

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
  /** Sans les concentrations retirées du site. */
  readonly cohortes = computed(() =>
    (donneesDe(this.lectureCohortes()) ?? []).map((c) => ({ ...c, concentrations: c.concentrations.filter((k) => !concentrationRetiree(k.id)) })),
  );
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
  readonly casesRemplies = computed(() => Object.values(this.parcours.choix().auChoix ?? {}).some((l) => l.some(Boolean)));
  /** Vrai si le PDF de la concentration ne montre que ses trimestres à elle, et renvoie à la filière classique. */
  private readonly pdfPartiel = computed(() => (this.parcours.profil().cohorte ?? '').slice(1, 5) < '2025');
  private readonly lectureClassique = lecture(
    () => {
      const { programme, cohorte, concentration } = this.parcours.profil();
      return this.pdfPartiel() && programme && cohorte && concentration !== CLASSIQUE ? `${programme}/${cohorte}` : null;
    },
    (cle) => this.donnees.grille(...(cle.split('/') as [string, string]), CLASSIQUE),
  );
  /** Le PDF de la filière classique, quand il faut l'ouvrir pour voir toute la grille. */
  readonly pdfClassique = computed(() => donneesDe(this.lectureClassique())?.pdf ?? null);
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
  /** Ceux qui ont besoin d'un équivalent : un cours libre se prend dans n'importe quelle université. */
  readonly aComparer = computed(() => this.enEchange().filter((c) => !c.libre));
  readonly creditsEchange = computed(() => {
    const g = this.grille();
    return g ? totalCredits(g, this.choix(), 'echange') : 0;
  });
  /** Vrai quand les cours en échange atteignent la charge que Poly demande : on peut choisir une université. */
  readonly chargeAtteinte = computed(() => this.creditsEchange() >= CHARGE_ECHANGE.min);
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
  /** Vrai dès qu'on sait quelles universités ont des cours sur le site, ou que cette lecture a échoué. */
  readonly couvertureLue = computed(() => this.lectureCouverture() !== null);
  /** Vrai quand le site n'a aucun cours d'une université : on ne peut pas y choisir ses crédits. Faux tant qu'on ne le sait pas. */
  readonly sansCours = (id: string): boolean => {
    const couverture = donneesDe(this.lectureCouverture());
    return couverture !== null && !couverture[id]?.cours;
  };
  /** Vrai quand Poly nomme des programmes pour cette université, mais pas celui de l'étudiant. Sans liste, on n'en sait rien. */
  readonly programmeAbsent = (id: string): boolean => {
    const noms = this.universites().find((u) => u.id === id)?.moveOn.programmes?.noms;
    const programme = this.programme()?.nom;
    return !!noms && !!programme && !noms.includes(programme);
  };
  /** Les crédits en échange qui peuvent se faire là-bas : un cours libre se prend partout, les autres demandent un bon équivalent. */
  readonly creditsPossibles = (id: string): number => {
    const sigles = this.equivalentsParUniversite().get(id);
    return sigles ? this.enEchange().reduce((t, c) => (c.libre || sigles.includes(c.sigle) ? t + (c.credits ?? 0) : t), 0) : 0;
  };
  /** Pourquoi les cours d'une université ne sont pas lus ; `null` si on ne le sait pas. */
  readonly raisonNonLue = (id: string): string | null => donneesDe(this.lectureCouverture())?.[id]?.raison ?? null;

  private readonly lectureCompares = lecture(
    () => this.parcours.universite(),
    (id) => this.donnees.coursHotes(id),
  );
  /** Toute l'offre de l'université, si elle la publie : lue seulement avec un cours libre dans l'échange. */
  private readonly cleOffre = computed(() => {
    const f = donneesDe(this.lectureCompares());
    return f?.coursLibres && this.enEchange().some((c) => c.libre) ? f.universite : null;
  });
  private readonly lectureOffre = lecture(this.cleOffre, (id) => this.donnees.coursLibres(id));
  readonly offre = computed(() => donneesDe(this.lectureOffre()));
  private readonly comparesEtOffre = ensemble(this.lectureCompares, this.lectureOffre);
  /** Les cours d'accueil : ceux qui sont comparés et, s'il le faut, le reste de l'offre. */
  readonly lectureCoursHotes: Lecture<unknown> = Object.assign(
    computed(() => (this.cleOffre() ? this.comparesEtOffre() : this.lectureCompares())),
    { recharger: () => this.comparesEtOffre.recharger() },
  );
  readonly coursHotes = computed(() => hotesDe(donneesDe(this.lectureCompares()), this.offre()));
  private readonly recommandationsDemandees = signal(false);
  /** Les cours au choix servent dès qu'il y en a de choisis, ou à recommander. */
  private readonly avecChoix = computed(() => this.recommandationsDemandees() || this.casesRemplies());
  /** Les correspondances des cours de la grille, et celles des cours au choix s'ils servent. */
  readonly lectureCorrespondances = lecture(
    // Un changement de clé relit : le fichier des cours au choix ne s'ajoute que s'ils servent.
    () => this.parcours.universite() && `${this.parcours.universite()}${this.avecChoix() ? '+choix' : ''}`,
    () => this.donnees.toutesCorrespondances(this.parcours.universite() ?? '', this.avecChoix()),
  );
  readonly correspondances = computed(() => donneesDe(this.lectureCorrespondances()));

  /** À appeler à l'ouverture d'une case à remplir. */
  demanderOptions(): void {
    this.optionsDemandees.set(true);
  }

  /** À appeler par l'écran qui recommande des cours au choix. */
  demanderRecommandations(): void {
    this.optionsDemandees.set(true);
    this.recommandationsDemandees.set(true);
  }

  /** À appeler par un écran qui montre d'autres universités que la choisie. */
  demanderUniversites(): void {
    this.universitesDemandees.set(true);
  }

  /** Chaque cours en échange et ce qui est retenu pour lui. */
  readonly lignes = computed(() =>
    lignesDe(this.enEchange(), this.parcours.retenus(), this.correspondances() ?? [], this.coursHotes(), this.lectureCoursHotes()?.etat === 'ok'),
  );
  readonly nombreRetenus = computed(() => this.lignes().filter((l) => l.retenu).length);
  readonly creditsRetenus = computed(() => creditsRetenus(this.lignes()));
  /** Les crédits retenus dans une université, sans avoir à lire ses cours. */
  readonly creditsDe = (id: string): number => {
    if (id === this.parcours.universite() && this.correspondances()) return this.creditsRetenus();
    const retenus = this.parcours.retenusDe(id);
    return this.enEchange().reduce((t, c) => (retenus[c.sigle] ? t + (c.credits ?? 0) : t), 0);
  };

  /** Ce qui manque avant de choisir une université, ou `null` (aussi pendant que la grille se charge). */
  readonly avantUniversite = computed(() => {
    if (!this.parcours.cleGrille())
      return { titre: 'Commence par ta grille', phrase: 'Elle dit quels cours chercher ailleurs.', vers: '/profil', libelle: 'Compléter mon profil' };
    if (!this.grille() || this.chargeAtteinte()) return null;
    const { min } = CHARGE_ECHANGE;
    return {
      titre: `Choisis d’abord ${min} crédits à faire en échange`,
      phrase: `Il t’en manque ${min - this.creditsEchange()}.`,
      vers: '/grille',
      libelle: 'Ouvrir ma grille',
    };
  });

  /** Ce qui manque avant de pouvoir faire un bilan, ou `null`. */
  readonly avantBilan = computed(() => {
    if (!this.parcours.cleGrille()) return { phrase: 'Commence par ton profil : il donne ta grille.', vers: '/profil', libelle: 'Compléter mon profil' };
    if (!this.parcours.universite()) return { phrase: 'Il manque l’université où tu veux aller.', vers: '/universite', libelle: 'Choisir une université' };
    if (this.grille() && this.enEchange().length === 0)
      return { phrase: 'Coche au moins un cours « À faire en échange ».', vers: '/grille', libelle: 'Ouvrir ma grille' };
    return null;
  });

  /** Les étapes déjà faites, par chemin. */
  readonly faites = computed<ReadonlySet<string>>(() => {
    const faites = new Set<string>();
    if (this.parcours.cleGrille()) faites.add('profil');
    if (this.chargeAtteinte()) faites.add('grille');
    if (this.parcours.universite()) faites.add('universite');
    const retenues = this.parcours.universitesRetenues();
    if (retenues.length > 0) faites.add('universite');
    if (this.grille() && retenues.some((id) => this.creditsDe(id) >= CHARGE_ECHANGE.min)) faites.add('correspondance');
    return faites;
  });
}
