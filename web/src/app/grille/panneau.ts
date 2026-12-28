import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { type CoursOption, jamaisAuContrat, LIBELLES_NON_COMPARE, type ListeCours } from '@shared/mvp';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { donneesDe, ensemble, lecture } from '../commun/lecture';
import { ZoneMessage } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { contient } from '../commun/texte';
import { DonneesService } from '../donnees/donnees';
import { DossierService } from '../parcours/dossier';
import { type ChoixGrille, type Mode, ParcoursService } from '../parcours/parcours';
import {
  type CoursAffiche,
  coursDe,
  coursOrientation,
  dAutreOrientation,
  enCoursAffiche,
  type Emplacement,
  estLibre,
  type EtatOption,
  etatOption,
  type Orientation,
  orientationDe,
  poser,
  cocherCase,
  retirer,
} from './auChoix';
import { nomTrimestre, titreSection } from './disposition';
import { GestesService } from './gestes';
import { basculer, completer, modeDe } from './regles';
import { phraseExigences } from './textes';

/** Un cours qu'on peut mettre dans la case. */
interface LigneOption {
  cours: CoursOption;
  etat: EtatOption;
  /** Universités où il a un équivalent ; `null` s'il n'est pas comparé. */
  universites: number | null;
  couverture: string;
  exigences: string;
}

const universites = (n: number): string => `${n} université${n > 1 ? 's' : ''}`;

/**
 * Les cours qui peuvent prendre une place de la grille, les mieux couverts à l'étranger d'abord. À côté de la grille sur
 * ordinateur, qui reste cliquable ; par-dessus sur téléphone.
 */
@Component({
  selector: 'app-panneau-case',
  imports: [EtatLecture, Icone, SourceLien, ZoneMessage],
  templateUrl: './panneau.html',
  styleUrl: './panneau.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanneauCase {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);
  private readonly gestes = inject(GestesService);
  protected readonly dossier = inject(DossierService);
  protected readonly telephone = inject(EcranService).telephone;

  readonly place = input.required<Emplacement>();
  /** Ce que la grille coche : un cours choisi pendant « Déjà complété » l'est tout de suite. */
  readonly mode = input<Mode>('echange');
  readonly fermer = output<void>();

  private readonly lectureResumes = lecture(
    () => 'equivalences',
    () => this.donnees.equivalences(),
  );
  protected readonly lectures = ensemble(this.dossier.lectureOptions, this.lectureResumes);
  private readonly resumes = computed(() => new Map((donneesDe(this.lectureResumes()) ?? []).map((c) => [c.sigle, c])));
  /** La case et ses listes, une fois tout lu. */
  protected readonly laCase = computed(() =>
    this.lectures()?.etat === 'ok' ? (this.dossier.cases().find((c) => c.cle === this.place().cle) ?? null) : null,
  );

  /** Ne change qu'avec l'emplacement ; `place` change aussi à chaque cours choisi. */
  private readonly cle = computed(() => this.place().id);
  /** Repartent de zéro quand une autre case s'ouvre. */
  private readonly orientationVue = linkedSignal<string, string | null>({ source: this.cle, computation: () => null });
  protected readonly recherche = linkedSignal<string, string>({ source: this.cle, computation: () => '' });

  /** Les cours déjà choisis dans des cases d'orientation : en changer les retire. */
  protected readonly dejaOrientation = computed(() => coursOrientation(this.dossier.cases(), this.dossier.choix()));
  /** L'orientation commencée ailleurs, qui empêche de remplir cette case. */
  protected readonly autre = computed(() => {
    const c = this.laCase();
    return c && dAutreOrientation(c, this.dossier.choix()) ? this.dossier.choix().orientation : null;
  });
  protected readonly orientation = computed(() => {
    const c = this.laCase();
    if (!c) return null;
    return orientationDe(c, this.dossier.choix()) ?? c.orientations.find((o) => o.nom === this.orientationVue()) ?? null;
  });

  protected readonly blocs = computed(() =>
    (this.orientation()?.listes ?? this.laCase()?.listes ?? []).map((liste) => {
      const libre = estLibre(liste);
      const lignes = this.lignes(liste);
      return { liste, libre, total: lignes.length, lignes: libre ? lignes.filter((l) => contient(`${l.cours.sigle} ${l.cours.titre}`, this.recherche())) : lignes };
    }),
  );

  /** Ce qu'on peut faire du cours choisi. */
  protected readonly etats: readonly { mode: Mode | null; libelle: string }[] = [
    { mode: 'echange', libelle: 'À faire en échange' },
    { mode: 'complete', libelle: 'Déjà complété' },
    { mode: null, libelle: 'À faire à Poly' },
  ];
  protected readonly modeChoisi = computed(() => {
    const sigle = this.place().cours?.sigle;
    return sigle ? modeDe(sigle, this.dossier.choix()) : null;
  });
  protected readonly jamais = jamaisAuContrat;
  /** Pourquoi le dernier clic a été refusé. */
  protected readonly refus = signal('');

  protected readonly titre = computed(() => titreSection(this.place().section));
  /** « Trimestre 7, 3 cr. » ; sans trimestre quand la grille officielle n'en donne pas. */
  protected readonly sousTitre = computed(() => {
    const { section, credits } = this.place();
    return [section.position && nomTrimestre(section.position), credits !== null && `${credits} cr.`].filter(Boolean).join(', ');
  });
  /** Vrai si la liste publiée est celle d'une autre année que la grille. */
  protected readonly autreAnnee = computed(() => {
    const annee = this.dossier.options()?.annee.slice(0, 4);
    return !!annee && !this.parcours.profil().cohorte?.includes(`A${annee}`);
  });

  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');
  private readonly titreCase = viewChild.required<ElementRef<HTMLElement>>('titreCase');

  constructor() {
    this.dossier.demanderOptions();
    // jsdom n'a ni `show` ni `showModal`.
    afterRenderEffect(() => {
      const d = this.dialogue().nativeElement;
      const parDessus = this.telephone();
      if (d.open) d.close?.();
      if (parDessus) d.showModal?.();
      else d.show?.();
    });
    afterRenderEffect(() => {
      this.cle();
      this.telephone();
      this.refus.set('');
      this.versLeTitre();
    });
  }

  protected texteAilleurs(c: CoursAffiche): string {
    return `${c.case ? 'Déjà choisi' : 'Déjà dans ta grille'} : ${nomTrimestre(c.position)}`;
  }

  /** « 14 cours, 13 avec un équivalent. Le mieux couvert : MTH8408, 31 universités. » */
  protected resumeOrientation(o: Orientation): string {
    if (o.listes.some(estLibre)) return 'Poly ne publie pas de liste pour cette orientation.';
    const lignes = o.listes.flatMap((l) => this.lignes(l));
    const uniques = [...new Map(lignes.map((l) => [l.cours.sigle, l])).values()].sort((a, b) => (b.universites ?? -1) - (a.universites ?? -1));
    const avec = uniques.filter((l) => l.universites).length;
    const [mieux] = uniques;
    return `${uniques.length} cours, ${avec} avec un équivalent.${mieux?.universites ? ` Le mieux couvert : ${mieux.cours.sigle}, ${universites(mieux.universites)}.` : ''}`;
  }

  protected voirOrientation(nom: string | null): void {
    this.orientationVue.set(nom);
    this.versLeTitre();
  }

  /** Le cours prend la place : le panneau se ferme, et la grille le montre. */
  protected choisir({ cours }: LigneOption): void {
    const c = this.laCase();
    if (!c) return;
    const { section, rang } = this.place();
    const pose = poser(this.dossier.choix(), c, cours, this.orientation()?.nom ?? null, rang);
    const [grille, options] = [this.dossier.grille(), this.dossier.options()];
    if (this.mode() === 'complete' && grille && options) {
      // Fait à Poly : lui, et ses préalables. S'il demande plus de crédits qu'il n'y en a de cochés, il attend dans sa case.
      const sans = { ...pose, aFaireEnEchange: pose.aFaireEnEchange.filter((s) => s !== cours.sigle) };
      const avecLui = { ...grille, cours: [...grille.cours, enCoursAffiche(cours, options, section, rang)] };
      const r = completer(avecLui, sans, [cours.sigle]);
      this.changer(r.choix, `${cours.sigle} choisi${r.sigles.length > 0 ? ' et marqué complété' : ''}`);
      return this.fermer.emit();
    }
    const choix = pose;
    this.changer(choix, `${cours.sigle} choisi${choix.aFaireEnEchange.includes(cours.sigle) ? ' et ajouté à l’échange' : ''}`);
    this.fermer.emit();
  }

  /** N'importe quel cours de l'université d'accueil : il se choisit plus tard. */
  protected choisirLibre(): void {
    const grille = this.dossier.grille();
    if (!grille) return;
    const { sigle, choix } = cocherCase(this.dossier.choix(), this.dossier.cases(), grille, this.place(), 'echange');
    this.changer(choix, `${sigle} ajouté à l’échange`);
    this.fermer.emit();
  }

  /** En échange, déjà complété, ou ni l'un ni l'autre ; mêmes règles qu'un clic sur la grille. */
  protected marquer(sigle: string, mode: Mode | null): void {
    const grille = this.dossier.grille();
    const choix = this.dossier.choix();
    const actuel = modeDe(sigle, choix);
    const vise = mode ?? actuel;
    if (!grille || !vise || mode === actuel) return;
    if (mode === 'complete') {
      const r = completer(grille, choix, [sigle]);
      this.refus.set(r.manque ? `Il faut d’abord avoir complété ${r.manque.credits} crédits.` : '');
      if (r.sigles.length === 0) return this.parcours.majChoix({ ...choix });
      return this.changer(r.choix, `${sigle} marqué complété`);
    }
    const r = basculer(grille, choix, sigle, vise);
    // Le bouton radio cliqué ne reste pas coché après un refus.
    if (!r.accepte) this.parcours.majChoix({ ...choix });
    else this.changer(r.choix, mode === 'echange' ? `${sigle} ajouté à l’échange` : `${sigle} à faire à Poly`);
  }

  protected retirer(sigle: string): void {
    // L'orientation vue reste ouverte, même quand son dernier cours s'en va.
    this.orientationVue.set(this.orientation()?.nom ?? null);
    this.changer(retirer(this.dossier.choix(), [sigle], this.dossier.cases()), `${sigle} retiré`);
  }

  protected changerOrientation(): void {
    const sigles = this.dejaOrientation();
    this.orientationVue.set(null);
    this.changer(retirer(this.dossier.choix(), sigles, this.dossier.cases()), `${sigles.join(', ')} retiré${sigles.length > 1 ? 's' : ''}`);
    this.versLeTitre();
  }

  private changer(choix: ChoixGrille, texte: string): void {
    this.gestes.faire(texte, choix);
  }

  private lignes(liste: ListeCours): LigneOption[] {
    const options = this.dossier.options();
    const grille = this.dossier.grille();
    const c = this.laCase();
    if (!options || !grille || !c) return [];
    return coursDe(liste, options, c.exclus)
      .map((cours) => ({ cours, etat: etatOption(cours.sigle, this.place(), grille), exigences: phraseExigences(cours), ...this.couverture(cours) }))
      .sort((a, b) => (b.universites ?? -1) - (a.universites ?? -1));
  }

  private couverture({ sigle, comparaison }: CoursOption): { universites: number | null; couverture: string } {
    if (comparaison === 'orientation') return { universites: null, couverture: 'Non comparé' };
    if (comparaison !== 'comparee') return { universites: null, couverture: LIBELLES_NON_COMPARE[comparaison] };
    const n = this.resumes().get(sigle)?.universites;
    if (n === undefined) return { universites: null, couverture: 'Équivalents : Non disponible' };
    return { universites: n, couverture: n > 0 ? `${universites(n)} avec un équivalent` : 'Pas encore d’équivalent' };
  }

  private versLeTitre(): void {
    this.titreCase().nativeElement.focus({ preventScroll: true });
  }
}
