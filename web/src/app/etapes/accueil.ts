import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QUI_DECIDE } from '@shared/mvp';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { ETAPES } from './etapes';

/** Page d'accueil : ce que fait l'outil, ses limites, et « Commencer » ou « Reprendre ». */
@Component({
  selector: 'app-accueil',
  imports: [RouterLink, SourceLien],
  templateUrl: './accueil.html',
  styleUrl: './accueil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeAccueil {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);

  protected readonly etapes = ETAPES;
  protected readonly quiDecide = QUI_DECIDE;
  protected readonly entame = computed(() => this.parcours.profil().programme !== null || this.dossier.faites().size > 0);
  /** La première étape qui reste à faire. */
  protected readonly prochaine = computed(() => ETAPES.find((e) => !this.dossier.faites().has(e.chemin)) ?? ETAPES[0]);

  protected readonly programmes = computed(() =>
    this.dossier
      .programmes()
      .filter((p) => p.statut === 'actif')
      .map((p) => p.nom)
      .join(', '),
  );
  protected readonly etendue = computed(() => {
    const u = this.dossier.universites();
    const pays = [...new Set(u.map((x) => x.pays))];
    return u.length === 0 ? null : `${u.length} universités, ${pays.length === 1 ? nomPays(pays[0]) : `${pays.length} pays`}`;
  });

  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');

  protected demander(): void {
    this.dialogue().nativeElement.showModal();
  }

  protected recommencer(): void {
    const avant = this.parcours.photo();
    this.parcours.recommencer();
    this.messages.dire('Choix effacés', () => this.parcours.restaurer(avant));
  }
}
