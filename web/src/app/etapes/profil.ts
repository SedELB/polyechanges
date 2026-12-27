import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import type { Grille } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { donneesDe, lecture } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { annees } from '../commun/texte';
import { Suite } from '../commun/suite';
import { DonneesService, type Resultat } from '../donnees/donnees';
import { ApercuGrille } from '../grille/apercu';
import { Souple } from '../mouvement/souple';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Étape 1 : programme, année d'admission et concentration, et la grille qui se dessine à côté. */
@Component({
  selector: 'app-profil',
  imports: [EtatLecture, ApercuGrille, Souple, Suite],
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

  private readonly donnees = inject(DonneesService);
  /** La grille à montrer : celle choisie ; avant la concentration, la filière classique de l'année. */
  private readonly cleApercu = computed(() => {
    const [programme, cohorte] = [this.dossier.programme(), this.dossier.cohorte()];
    const concentration = this.dossier.concentration() ?? cohorte?.concentrations[0];
    return programme && cohorte && concentration ? `${programme.code}/${cohorte.id}/${concentration.id}` : null;
  });
  private readonly lectureApercu = lecture(
    () => this.cleApercu(),
    (cle) => this.donnees.grille(...(cle.split('/') as [string, string, string])),
  );
  /** Celle d'avant reste à l'écran pendant que la suivante se lit : la vague passe de l'une à l'autre, sans revenir au vide. */
  protected readonly grille = linkedSignal<{ cle: string | null; lu: Resultat<Grille> | null }, Grille | null>({
    source: () => ({ cle: this.cleApercu(), lu: this.lectureApercu() }),
    computation: ({ cle, lu }, avant) => (cle === null ? null : lu === null ? (avant?.value ?? null) : donneesDe(lu)),
  });
  protected readonly titreApercu = computed(() => {
    const cohorte = this.dossier.cohorte();
    if (!cohorte) return 'Ta grille';
    return `${annees(cohorte.id)}, ${this.dossier.concentration()?.nom ?? cohorte.concentrations[0]?.nom ?? ''}`;
  });

  protected readonly annees = annees;

  protected choisirProgramme(code: string): void {
    this.changer(() => this.parcours.choisirProgramme(code || null));
  }

  protected choisirCohorte(id: string): void {
    this.changer(() => this.parcours.choisirCohorte(id || null));
  }

  protected choisirConcentration(id: string): void {
    this.changer(() => this.parcours.choisirConcentration(id || null));
  }

  /** Rien n'avance tout seul : l'étudiant regarde sa grille, puis passe à la suite par le bouton. Quitter une grille déjà choisie peut s'annuler ; ses cours cochés restent gardés. */
  private changer(faire: () => void): void {
    const avant = this.parcours.photo();
    const grilleAvant = this.parcours.cleGrille();
    faire();
    if (grilleAvant !== null && grilleAvant !== this.parcours.cleGrille())
      this.messages.dire('Profil modifié', () => this.parcours.restaurer(avant));
  }
}
