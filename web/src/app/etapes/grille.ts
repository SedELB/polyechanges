import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, REGLE_JAMAIS_AU_CONTRAT } from '@shared/mvp';
import { Aide } from '../commun/aide';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { titreSection } from '../grille/disposition';
import { GrapheGrille, type Refus } from '../grille/graphe';
import { avertissements, basculer, coursSansCredits, ecartDeCharge, modeDe, texteExigence } from '../grille/regles';
import { NOM_MODE, texteAvertissement } from '../grille/textes';
import { Trimestres } from '../grille/trimestres';
import { DossierService } from '../parcours/dossier';
import { type Mode, ParcoursService } from '../parcours/parcours';

/** Étape 2 : grille de cheminement interactive. */
@Component({
  selector: 'app-grille',
  imports: [NgTemplateOutlet, RouterLink, Aide, EtatLecture, Icone, SourceLien, Suite, GrapheGrille, Trimestres],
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
  protected readonly sectionsSansPlace = computed(() => this.dossier.grille()?.sectionsVides.filter((s) => !s.position) ?? []);

  /** Dernier clic refusé, affiché sur le cours concerné jusqu'au clic suivant. */
  protected readonly refus = signal<Refus | null>(null);

  protected readonly nomMode = NOM_MODE;
  protected readonly texteAvertissement = texteAvertissement;
  protected readonly titreSection = titreSection;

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
