import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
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
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { ETAPES } from './etapes';

/** Page d'accueil : ce que fait l'outil, et « Commencer » ou « Reprendre » là où on s'était arrêté. */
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
  private readonly guide = inject(GuideService);
  private readonly routeur = inject(Router);
  /** Là où l'étudiant s'était arrêté ; sinon la première étape qui reste à faire. */
  protected readonly depart = computed(() => {
    const reprise = this.entame() ? this.guide.reprise() : null;
    const etape = ETAPES.find((e) => (reprise ? reprise.split('?')[0] === `/${e.chemin}` : !this.dossier.faites().has(e.chemin))) ?? ETAPES[0];
    return { titre: etape.titre, vers: this.routeur.parseUrl(reprise ?? `/${etape.chemin}`) };
  });

  private readonly apercu = lecture(
    () => 'apercu',
    () => this.donnees.apercu(),
  );
  protected readonly etendue = computed(() => {
    const a = donneesDe(this.apercu());
    return a && `${a.universites} universités dans ${a.pays} pays, dont ${a.comparees} aux cours déjà comparés`;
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
