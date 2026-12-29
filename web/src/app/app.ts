import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, Injector, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Bulle } from './commun/bulle';
import { Icone } from './commun/icone';
import { Logo } from './commun/logo';
import { MessagesService, ZoneMessage } from './commun/messages';
import { Pied } from './commun/pied';
import { MenuProfil } from './compte/menu';
import { ETAPES } from './etapes/etapes';
import { MouvementService } from './mouvement/mouvement';
import { Progres } from './mouvement/progres';
import { DossierService, nomPays } from './parcours/dossier';
import { GuideService, PAR_UNIVERSITE } from './parcours/guide';
import { ParcoursService } from './parcours/parcours';
import { ThemeService } from './theme/theme';
import { Visite } from './visite/visite';
import { CarteVoyage } from './voyage/carte';
import { VoyageService } from './voyage/voyage';

/** Le temps de lire une proposition, plus long que pour un simple « Annuler ». */
const DUREE_AVIS = 12_000;
/** La couleur de chaque étape, comme `data-etape` dans `styles.css`. */
const TEINTES = [1, 2, 3, 4, 2, 1];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Bulle, CarteVoyage, Icone, Logo, MenuProfil, Pied, Progres, Visite, ZoneMessage],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '[attr.data-etape]': 'ecran()', '[class.sans-etapes]': '!avecEtapes()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly injecteur = inject(Injector);
  protected readonly etapes = ETAPES;
  protected readonly theme = inject(ThemeService);
  private readonly dossier = inject(DossierService);
  private readonly messages = inject(MessagesService);
  private readonly guide = inject(GuideService);
  protected readonly entame = this.guide.entame;
  protected readonly voyage = inject(VoyageService);
  private readonly parcours = inject(ParcoursService);
  /** Le bilan se lit : une fois au dossier, il est fait. */
  /** Pour le timbre d'arrivée, quand l'avion du logo part en échange. */
  protected readonly paysChoisi = computed(() => {
    const u = this.dossier.universite();
    return u ? nomPays(u.pays) : null;
  });
  protected readonly faites = computed(() => (this.ecran() === 'dossier' && this.guide.faites().has('correspondance') ? new Set([...this.guide.faites(), 'bilan']) : this.guide.faites()));
  protected readonly fermees = this.guide.fermees;
  /** La couleur du trait à chaque pastille : celle de l'étape si elle est faite ou ouverte, gris sinon. Entre deux, elles se fondent. */
  protected readonly traits = computed(() =>
    ETAPES.map((e, i) => (this.faites().has(e.chemin) || this.ecran() === e.chemin ? `var(--teinte-${TEINTES[i]})` : 'var(--ligne)')),
  );

  protected readonly chemin = signal<string | null>(null);
  /** L'écran ouvert donne sa couleur à toute la page (`data-etape`, dans `styles.css`). */
  protected readonly ecran = computed(() => this.chemin()?.slice(1) || null);
  /** L'accueil explique déjà les étapes ; ailleurs, elles attendent que le parcours soit commencé. */
  protected readonly avecEtapes = computed(() => {
    const ecran = this.ecran();
    return ecran !== null && (this.guide.entame() || ETAPES.some((e) => e.chemin === ecran));
  });

  constructor() {
    const mouvement = inject(MouvementService);
    if (mouvement.aSignaler()) this.messages.dire('Ce site est animé', () => mouvement.choisir(false), 'Couper les animations', DUREE_AVIS);
    const routeur = inject(Router);
    // Un lien direct vers une étape fermée mène à celle qui reste à finir. Vérifié une fois par écran ouvert, dès que la grille est lue :
    // ce qui change ensuite sur la page ne déplace personne.
    let verifie: string | null = null;
    effect(() => {
      const ecran = this.ecran();
      const etape = ETAPES.find((e) => e.chemin === ecran);
      if (etape && this.parcours.cleGrille() && !this.dossier.grille()) return;
      untracked(() => {
        if (verifie === ecran) return;
        verifie = ecran;
        const raison = etape && this.fermees().get(etape.chemin);
        if (!raison) return;
        void routeur.navigate(['/' + this.guide.aFinir().chemin], { replaceUrl: true });
        this.attendre(etape.titre, raison);
      });
    });
    const abonnement = routeur.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const chemin = e.urlAfterRedirects.split('?')[0];
      const avant = this.chemin();
      this.chemin.set(chemin);
      if (!this.fermees().has(chemin.slice(1))) this.guide.noter(e.urlAfterRedirects);
      // Changement d'écran (pas la première page, ni un choix dans la même page) : haut de page et focus sur le titre.
      if (avant !== null && avant !== chemin) this.annoncerEcran();
    });
    inject(DestroyRef).onDestroy(() => abonnement.unsubscribe());
    // Même écran, autre université : son contenu arrive aussi, au lieu de se remplacer sur place.
    const { universite } = this.parcours;
    let avant = universite();
    effect(() => {
      const u = universite();
      if (u && avant && u !== avant && PAR_UNIVERSITE.includes(untracked(this.chemin) ?? '')) mouvement.arriver('main > :last-child > :not(app-suite)');
      avant = u;
    });
  }

  /** Une étape fermée ne s'ouvre pas : on dit ce qu'elle attend. */
  protected attendre(titre: string, raison: string | undefined): void {
    if (raison) this.messages.dire(`${titre} s’ouvre ${raison}`);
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
        // Un écran ouvert sur une question : c'est elle qu'on lit, et qu'on amène à l'écran.
        const question = this.document.querySelector<HTMLElement>('main [data-question]');
        if (question) return question.focus();
        const titre = this.document.querySelector<HTMLElement>('main h1');
        titre?.setAttribute('tabindex', '-1');
        titre?.focus({ preventScroll: true });
      },
      { injector: this.injecteur },
    );
  }
}
