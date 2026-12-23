import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, REGLE_JAMAIS_AU_CONTRAT } from '@shared/mvp';
import { Aide } from '../commun/aide';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { dAutreOrientation } from '../grille/auChoix';
import { CaseARemplir } from '../grille/case';
import { sectionsPlacees } from '../grille/disposition';
import { GrapheGrille, type Refus } from '../grille/graphe';
import { PanneauCase } from '../grille/panneau';
import { avertissements, basculer, coursSansCredits, ecartDeCharge, modeDe, texteExigence } from '../grille/regles';
import { NOM_MODE, texteAvertissement } from '../grille/textes';
import { Trimestres } from '../grille/trimestres';
import { DossierService } from '../parcours/dossier';
import { type Mode, ParcoursService } from '../parcours/parcours';

/** Étape 2 : grille de cheminement interactive. */
@Component({
  selector: 'app-grille',
  imports: [NgTemplateOutlet, RouterLink, Aide, EtatLecture, Icone, SourceLien, Suite, CaseARemplir, GrapheGrille, PanneauCase, Trimestres],
  templateUrl: './grille.html',
  styleUrl: './grille.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeGrille {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);
  protected readonly telephone = inject(EcranService).telephone;

  /** Le plan (absent sur téléphone), pour le faire défiler depuis la barre. */
  protected readonly graphe = viewChild(GrapheGrille);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly cle = this.parcours.cleGrille;
  protected readonly mode = signal<Mode>('complete');

  protected readonly avertissements = computed(() => {
    const g = this.dossier.grille();
    return g ? avertissements(g, this.dossier.choix()) : [];
  });
  protected readonly ecart = computed(() => ecartDeCharge(this.dossier.creditsEchange()));
  /** Cours cochés sans crédits publiés, par mode (non comptés dans les totaux). */
  protected readonly sansCredits = computed(() => {
    const g = this.dossier.grille();
    const choix = this.dossier.choix();
    return g ? { complete: coursSansCredits(g, choix, 'complete'), echange: coursSansCredits(g, choix, 'echange') } : { complete: 0, echange: 0 };
  });
  private readonly placees = computed(() => {
    const g = this.dossier.grille();
    return g ? sectionsPlacees(g) : [];
  });
  /** Les cases que le PDF ne place dans aucun trimestre, avec les cours choisis pour elles. */
  protected readonly sansTrimestre = computed(() =>
    this.placees()
      .filter((p) => !p.section.position)
      .map((place) => ({ place, cours: this.dossier.grille()?.cours.filter((c) => c.case === place.cle) ?? [] })),
  );

  /** La case dont le panneau montre les cours. */
  private readonly cleOuverte = signal<string | null>(null);
  protected readonly caseOuverte = computed(() => this.placees().find((p) => p.cle === this.cleOuverte()) ?? null);
  /** Les cases d'une autre orientation que celle déjà commencée. */
  protected readonly casesAutres = computed(
    () => new Set(this.dossier.cases().filter((c) => dAutreOrientation(c, this.dossier.choix())).map((c) => c.cle)),
  );
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injecteur = inject(Injector);

  /** Dernier clic refusé, affiché sur le cours concerné jusqu'au clic suivant. */
  protected readonly refus = signal<Refus | null>(null);

  protected readonly nomMode = NOM_MODE;
  protected readonly texteAvertissement = texteAvertissement;
  protected readonly modeDe = modeDe;

  /** Ouvre les cours d'une case ; un deuxième clic la referme. */
  protected ouvrirCase(cle: string): void {
    if (this.cleOuverte() === cle) this.fermerCase();
    else this.cleOuverte.set(cle);
  }

  /** Ferme le panneau et rend le focus à sa case. */
  protected fermerCase(): void {
    const cle = this.cleOuverte();
    this.cleOuverte.set(null);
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

  protected basculer(sigle: string): void {
    const g = this.dossier.grille();
    if (!g) return;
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
