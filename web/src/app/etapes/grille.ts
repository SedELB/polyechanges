import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, type FichierOptions, REGLE_JAMAIS_AU_CONTRAT } from '@shared/mvp';
import { Aide } from '../commun/aide';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { DUREE_MESSAGE, MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import {
  cocherCase,
  type CoursAffiche,
  dAutreOrientation,
  type Emplacement,
  emplacementsDe,
  type GrilleAffichee,
  retirer,
  seCoche,
} from '../grille/auChoix';
import { GrapheGrille, type Refus } from '../grille/graphe';
import { PanneauCase } from '../grille/panneau';
import { direPrise, prendre } from '../grille/prendre';
import { avertissements, basculer, basculerTrimestre, ecartDeCharge, modeDe, texteExigence } from '../grille/regles';
import { NOM_MODE, texteAvertissement } from '../grille/textes';
import { Trimestres } from '../grille/trimestres';
import { Compteur } from '../mouvement/compteur';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { type Mode, ParcoursService } from '../parcours/parcours';

/** Étape 2 : grille de cheminement interactive. */
@Component({
  selector: 'app-grille',
  imports: [NgTemplateOutlet, RouterLink, Aide, Compteur, EtatLecture, Icone, SourceLien, Suite, GrapheGrille, PanneauCase, Trimestres],
  templateUrl: './grille.html',
  styleUrl: './grille.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeGrille {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);
  protected readonly telephone = inject(EcranService).telephone;

  /** Le plan (absent sur téléphone), pour le faire défiler depuis la barre. */
  protected readonly graphe = viewChild(GrapheGrille);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly cle = this.parcours.cleGrille;
  /** `?mode=echange` : on vient de Correspondance pour choisir un cours de plus. */
  protected readonly mode = signal<Mode>(inject(ActivatedRoute).snapshot.queryParamMap.get('mode') === 'echange' ? 'echange' : 'complete');

  protected readonly avertissements = computed(() => {
    const g = this.dossier.grille();
    return g ? avertissements(g, this.dossier.choix()) : [];
  });
  protected readonly ecart = computed(() => ecartDeCharge(this.dossier.creditsEchange()));
  /** Le chemin fait vers la charge minimale, de 0 à 1. */
  protected readonly partCharge = computed(() => Math.min(1, this.dossier.creditsEchange() / this.charge.min));
  /**
   * Les PDF officiels de la grille. Jusqu'en 2024, celui d'une concentration ne montre que ses trimestres à elle : la
   * filière classique, dont les autres sont identiques, est donnée à côté.
   */
  protected readonly pdfs = computed(() => {
    const g = this.dossier.grille();
    const classique = this.dossier.pdfClassique();
    if (!g) return [];
    return classique
      ? [
          { source: classique, libelle: 'Grille officielle (PDF)' },
          { source: g.pdf, libelle: `Partie ${this.dossier.concentration()?.nom ?? 'concentration'} (PDF)` },
        ]
      : [{ source: g.pdf, libelle: 'Grille officielle (PDF)' }];
  });

  /** L'emplacement dont le panneau montre les cours. */
  private readonly cleOuverte = signal<string | null>(null);
  protected readonly caseOuverte = computed(() => {
    const g = this.dossier.grille();
    const id = this.cleOuverte();
    return g && id ? (emplacementsDe(g).find((p) => p.id === id) ?? null) : null;
  });
  /** Une carte par case : la suivante arrive pendant que l'autre s'en va. */
  protected readonly panneaux = computed(() => [this.caseOuverte()].filter((p) => p !== null));
  /** Les cases d'une autre orientation que celle déjà commencée. */
  protected readonly casesAutres = computed(
    () => new Set(this.dossier.cases().filter((c) => dAutreOrientation(c, this.dossier.choix())).map((c) => c.cle)),
  );
  /**
   * Les emplacements vides qu'un clic coche tout de suite : déjà complétés, ceux où le cours ne change rien ; en échange, les
   * cours libres seulement, puisque les autres doivent être comparés.
   */
  protected readonly casesLibres = computed(() => {
    const g = this.dossier.grille();
    const direct = (p: Emplacement): boolean => seCoche(p.section) && (this.mode() === 'complete' || this.horsPoly().has(p.cle));
    return new Set(g && this.dossier.cases().length > 0 ? emplacementsDe(g).filter(direct).map((p) => p.id) : []);
  });
  /** Les cases qui acceptent n'importe quel cours de l'université d'accueil. */
  protected readonly horsPoly = computed(() => new Set(this.dossier.cases().filter((c) => c.libre).map((c) => c.cle)));
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injecteur = inject(Injector);

  /** Dernier clic refusé, affiché sur le cours concerné jusqu'au clic suivant. */
  protected readonly refus = signal<Refus | null>(null);

  protected readonly nomMode = NOM_MODE;
  protected readonly texteAvertissement = texteAvertissement;

  constructor() {
    // Les cases qui acceptent un cours libre se lisent dans la liste des cours au choix.
    this.dossier.demanderOptions();
    // Des cours cochés dans « Équivalences » : ils prennent leur place dès que la grille et ses cases sont lues.
    effect(() => {
      const [prevus, g, options] = [this.guide.prevus(), this.dossier.grille(), this.dossier.options()];
      if (prevus.length > 0 && g && options) untracked(() => this.prendre(prevus, g, options));
    });
  }

  private prendre(prevus: readonly string[], g: GrilleAffichee, options: FichierOptions): void {
    const avant = this.parcours.photo();
    const prise = prendre(g, this.dossier.cases(), options, this.dossier.choix(), prevus);
    this.guide.prevus.set([]);
    // Une grille encore vierge s'ouvre sur « Déjà complété » : c'est ce qu'il reste à dire.
    if (prise.choix.dejaCompletes.length > 0) this.mode.set('echange');
    if (prise.ajoutes.length > 0) this.parcours.majChoix(prise.choix);
    // Un cours laissé de côté : le temps de lire pourquoi.
    const duree = prise.faits.length + prise.sansPlace.length > 0 ? 2 * DUREE_MESSAGE : DUREE_MESSAGE;
    this.messages.dire(direPrise(prise), prise.ajoutes.length > 0 ? () => this.parcours.restaurer(avant) : null, 'Annuler', duree);
  }

  /** Ouvre les cours d'une case, ou de « Changer » ; un deuxième clic la referme. Une case où le cours ne compte pas se coche d'un clic. */
  protected ouvrirCase(cle: string): void {
    const g = this.dossier.grille();
    const place = g && emplacementsDe(g).find((p) => p.id === cle);
    if (place && !place.cours && this.casesLibres().has(place.id)) this.cocherCase(place, g);
    else if (this.cleOuverte() === cle) this.fermerCase();
    else this.cleOuverte.set(cle);
  }

  private cocherCase(place: Emplacement, g: GrilleAffichee): void {
    const avant = this.parcours.photo();
    const { sigle, choix } = cocherCase(this.dossier.choix(), this.dossier.cases(), g, place, this.mode());
    this.refus.set(null);
    this.cleOuverte.set(null);
    this.parcours.majChoix(choix);
    this.messages.dire(`${sigle} ${this.mode() === 'complete' ? 'marqué complété' : 'ajouté à l’échange'}`, () => this.parcours.restaurer(avant));
    this.versLaCase(place.id);
  }

  /** Un clic sur le cours d'une case le retire, quel que soit le mode : la case redevient vide, au même endroit. */
  private viderCase(cours: CoursAffiche): void {
    const avant = this.parcours.photo();
    this.refus.set(null);
    this.parcours.majChoix(retirer(this.dossier.choix(), [cours.sigle], this.dossier.cases()));
    this.messages.dire(`${cours.sigle} retiré`, () => this.parcours.restaurer(avant));
    this.versLaCase(`${cours.case}#${cours.rang}`);
  }

  /** Ferme le panneau et rend le focus à sa case. */
  protected fermerCase(): void {
    const cle = this.cleOuverte();
    this.cleOuverte.set(null);
    this.versLaCase(cle);
  }

  private versLaCase(cle: string | null): void {
    // Sur téléphone, rien ne prend le focus tant que le panneau couvre l'écran.
    afterNextRender(
      () => {
        const cases = [...this.hote.nativeElement.querySelectorAll<HTMLElement>('[data-case]')];
        cases.find((c) => c.dataset['case'] === cle)?.focus({ preventScroll: true });
      },
      { injector: this.injecteur },
    );
  }

  protected choisirMode(mode: Mode): void {
    this.mode.set(mode);
    this.refus.set(null);
  }

  /** Coche tout un trimestre dans le mode choisi, ou le décoche s'il l'est déjà. */
  protected basculerTrimestre(sigles: string[]): void {
    const g = this.dossier.grille();
    if (!g) return;
    const avant = this.parcours.photo();
    const mode = this.mode();
    const r = basculerTrimestre(g, this.dossier.choix(), sigles, mode);
    if (r.sigles.length === 0) {
      // Rien n'a pu être coché : le premier cours refusé dit pourquoi.
      const [premier] = r.refuses.length > 0 ? r.refuses : sigles;
      if (premier) this.basculer(premier);
      return;
    }
    this.refus.set(null);
    this.parcours.majChoix(r.choix);
    const n = r.sigles.length;
    const s = n > 1 ? 's' : '';
    const fait = r.coche ? (mode === 'complete' ? `marqué${s} complété${s}` : `ajouté${s} à l’échange`) : `décoché${s}`;
    const reste = r.refuses.length > 0 ? `. Il manque un préalable à ${r.refuses.join(', ')}` : '';
    this.messages.dire(`${n} cours ${fait}${reste}`, () => this.parcours.restaurer(avant));
  }

  protected basculer(sigle: string): void {
    const g = this.dossier.grille();
    if (!g) return;
    const pose = g.cours.find((c) => c.sigle === sigle && c.case);
    if (pose) return this.viderCase(pose);
    const avant = this.parcours.photo();
    const r = basculer(g, this.dossier.choix(), sigle, this.mode());
    if (r.accepte) {
      this.refus.set(null);
      this.parcours.majChoix(r.choix);
      const mode = modeDe(sigle, r.choix);
      const texte = mode === null ? `${sigle} décoché` : mode === 'complete' ? `${sigle} marqué complété` : `${sigle} ajouté à l’échange`;
      this.messages.dire(texte, () => this.parcours.restaurer(avant));
      return;
    }
    this.messages.fermer();
    this.refus.set(
      r.raison === 'prealables'
        ? {
            sigle,
            message: `${sigle} ne peut pas être coché « Déjà complété » : il faut d’abord ${r.prealables.map(texteExigence).join(' et ')}.`,
            source: null,
          }
        : { sigle, message: `${sigle} ne peut jamais faire partie d’un contrat d’études hors Québec.`, source: REGLE_JAMAIS_AU_CONTRAT.source },
    );
  }
}
