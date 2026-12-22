import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EtatLecture } from '../commun/etat-lecture';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Étape 1 : programme, cohorte et concentration, un choix à la fois. */
@Component({
  selector: 'app-profil',
  imports: [EtatLecture, SourceLien, Suite],
  templateUrl: './profil.html',
  styleUrl: './profil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeProfil {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);

  protected readonly actifs = computed(() => this.dossier.programmes().filter((p) => p.statut === 'actif'));
  protected readonly enConstruction = computed(() => this.dossier.programmes().filter((p) => p.statut !== 'actif'));
  /** Le premier choix qui reste à faire, ou `null`. */
  protected readonly manque = computed(() => {
    if (!this.dossier.programme()) return 'ton programme';
    if (!this.dossier.cohorte()) return 'ton année d’admission';
    return this.dossier.concentration() ? null : 'ta concentration';
  });

  protected choisirProgramme(code: string): void {
    this.changer(() => this.parcours.choisirProgramme(code || null));
  }

  protected choisirCohorte(id: string): void {
    this.changer(() => this.parcours.choisirCohorte(id || null));
  }

  protected choisirConcentration(id: string): void {
    this.changer(() => this.parcours.choisirConcentration(id || null));
  }

  /** Quitter une grille déjà choisie peut s'annuler ; ses cours cochés restent gardés. */
  private changer(faire: () => void): void {
    const avant = this.parcours.photo();
    const grilleAvant = this.parcours.cleGrille();
    faire();
    if (grilleAvant !== null && grilleAvant !== this.parcours.cleGrille())
      this.messages.dire('Profil modifié', () => this.parcours.restaurer(avant));
  }
}
