import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { QUI_DECIDE } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { donneesDe, lecture } from '../commun/lecture';
import { CompteService } from '../compte/compte';
import { FichiersService } from '../demande/fichiers';
import { DonneesService } from '../donnees/donnees';
import { Reseau } from '../mouvement/reseau';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { ETAPES } from './etapes';

/** Page d'accueil : ce que fait l'outil, ses limites, et « Commencer » ou « Reprendre ». */
@Component({
  selector: 'app-accueil',
  imports: [RouterLink, Icone, Reseau, SourceLien],
  templateUrl: './accueil.html',
  styleUrl: './accueil.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeAccueil {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  private readonly donnees = inject(DonneesService);
  private readonly fichiers = inject(FichiersService);
  protected readonly dossier = inject(DossierService);
  protected readonly compte = inject(CompteService);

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
  private readonly apercu = lecture(
    () => 'apercu',
    () => this.donnees.apercu(),
  );
  protected readonly etendue = computed(() => {
    const a = donneesDe(this.apercu());
    return a && `${a.universites} universités partenaires dans ${a.pays} pays, dont ${a.comparees} avec des cours comparés à ceux de Poly`;
  });

  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');

  protected demander(): void {
    this.dialogue().nativeElement.showModal();
  }

  protected recommencer(): void {
    const avant = this.parcours.photo();
    const fichiers = this.fichiers.tous();
    this.parcours.recommencer();
    this.fichiers.remplacer({});
    this.messages.dire('Choix effacés', () => {
      this.parcours.restaurer(avant);
      this.fichiers.remplacer(fichiers);
    });
  }
}
