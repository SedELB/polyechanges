import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, Injector, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Fil } from './commun/fil';
import { Icone } from './commun/icone';
import { MessagesService, ZoneMessage } from './commun/messages';
import { MenuProfil } from './compte/menu';
import { ETAPES } from './etapes/etapes';
import { MouvementService } from './mouvement/mouvement';
import { EffetsPointeur } from './mouvement/pointeur';
import { Progres } from './mouvement/progres';
import { DossierService } from './parcours/dossier';
import { GuideService, PAR_UNIVERSITE } from './parcours/guide';
import { ParcoursService } from './parcours/parcours';
import { ThemeService } from './theme/theme';
import { Visite } from './visite/visite';
import { CarteVoyage } from './voyage/carte';
import { VoyageService } from './voyage/voyage';

/** Le temps de lire une proposition, plus long que pour un simple « Annuler ». */
const DUREE_AVIS = 12_000;
const SANS_FIL = ['/', '/connexion', '/demandes', '/moi', '/confidentialite'];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CarteVoyage, Fil, Icone, MenuProfil, Progres, Visite, ZoneMessage],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly injecteur = inject(Injector);
  protected readonly etapes = ETAPES;
  protected readonly theme = inject(ThemeService);
  protected readonly voyage = inject(VoyageService);
  private readonly dossier = inject(DossierService);
  protected readonly faites = inject(GuideService).faites;
  protected readonly fermees = this.dossier.fermees;

  protected readonly chemin = signal<string | null>(null);
  /** Le rappel du plan ouvert : les pages du compte parlent de tous les plans. */
  protected readonly avecFil = computed(() => !SANS_FIL.includes(this.chemin() ?? '/'));

  constructor() {
    inject(EffetsPointeur).demarrer();
    const mouvement = inject(MouvementService);
    const messages = inject(MessagesService);
    if (mouvement.aSignaler()) messages.dire('Ce site est animé', () => mouvement.choisir(false), 'Couper les animations', DUREE_AVIS);
    const guide = inject(GuideService);
    const abonnement = inject(Router).events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const chemin = e.urlAfterRedirects.split('?')[0];
      const avant = this.chemin();
      this.chemin.set(chemin);
      guide.noter(e.urlAfterRedirects);
      // Changement d'écran (pas la première page, ni un choix dans la même page) : haut de page et focus sur le titre.
      if (avant !== null && avant !== chemin) this.annoncerEcran();
    });
    inject(DestroyRef).onDestroy(() => abonnement.unsubscribe());
    // Même écran, autre université : son contenu arrive aussi, au lieu de se remplacer sur place.
    const { universite } = inject(ParcoursService);
    let avant = universite();
    effect(() => {
      const u = universite();
      if (u && avant && u !== avant && PAR_UNIVERSITE.includes(untracked(this.chemin) ?? '')) mouvement.arriver('main > :last-child > :not(app-suite)');
      avant = u;
    });
  }

  /** Lien d'évitement : le hash de l'adresse sert au routage, donc le focus est déplacé ici. */
  protected allerAuContenu(e: Event): void {
    e.preventDefault();
    this.document.getElementById('contenu')?.focus();
  }

  private annoncerEcran(): void {
    afterNextRender(
      () => {
        this.document.defaultView?.scrollTo?.({ top: 0, behavior: 'instant' });
        const titre = this.document.querySelector<HTMLElement>('main h1');
        titre?.setAttribute('tabindex', '-1');
        titre?.focus({ preventScroll: true });
      },
      { injector: this.injecteur },
    );
  }
}
