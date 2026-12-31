import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { donneesDe, lecture } from '../commun/lecture';
import { CompteService } from '../compte/compte';
import { composer, nouvelleDemande, separer, titres } from '../compte/modele';
import { cleFichier, FichiersService } from '../demande/fichiers';
import { DonneesService } from '../donnees/donnees';
import { Aimant } from '../mouvement/aimant';
import { Reseau, tracerBranche } from '../mouvement/reseau';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { VoyageService } from '../voyage/voyage';
import { ETAPES } from './etapes';

/** L'air gardé au-dessus et au-dessous du schéma, quand il se cale sur la ligne. */
const AIR = 24;
/** Sous le titre, et le rayon du virage quand la ligne longe la marge. */
const SOUS_TITRE = 18;
const VIRAGE = 12;

/** Page d'accueil : ce que fait l'outil, « Commencer » ou « Reprendre » là où on s'était arrêté, et la fin quand tout est prêt. */
@Component({
  selector: 'app-accueil',
  imports: [NgTemplateOutlet, RouterLink, Icone, Aimant, Reseau],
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
  private readonly guide = inject(GuideService);
  protected readonly entame = this.guide.entame;
  protected readonly voyage = inject(VoyageService);
  private readonly routeur = inject(Router);
  private readonly injecteur = inject(Injector);
  /** Là où l'étudiant s'était arrêté ; sinon la première étape qui reste à faire. */
  protected readonly depart = computed(() => {
    const reprise = this.entame() ? this.guide.reprise() : null;
    const etape = ETAPES.find((e) => (reprise ? reprise.split('?')[0] === `/${e.chemin}` : !this.dossier.faites().has(e.chemin))) ?? ETAPES[0];
    return { titre: etape.titre, vers: this.routeur.parseUrl(reprise ?? `/${etape.chemin}`) };
  });

  /** Les dossiers ne se lisent que si tous les contrats y sont : sans cela, l'accueil reste léger. */
  private readonly aLire = computed(() => {
    const choix = this.guide.choix();
    return this.guide.modifiable() && choix.length > 0 && choix.every((id) => this.fichiers.tous()[cleFichier('contrat', id, this.compte.ouverte())]);
  });
  /** Tous les dossiers sont prêts : l'accueil devient la fin du parcours. */
  protected readonly fini = computed(() => {
    const d = this.guide.dossiers();
    return d?.fini() ? { choix: d.tous()!, depot: d.depot() } : null;
  });
  protected readonly occupe = signal(false);
  protected readonly faites = this.guide.faites;

  private readonly scene = viewChild.required<ElementRef<HTMLElement>>('scene');
  /** Le tracé suit la mise en page : il est mesuré, et repris quand elle change. */
  protected readonly ligne = signal<{ trace: string; x: number; y: number } | null>(null);
  /** De combien le schéma descend ou monte pour que la ligne arrive droit sur la gare. Sa hauteur change avec les cours proposés. */
  protected readonly cale = signal(0);

  constructor() {
    const fin = inject(DestroyRef);
    afterNextRender(() => {
      const scene = this.scene().nativeElement;
      const Observateur = scene.ownerDocument.defaultView?.ResizeObserver;
      if (!Observateur) return;
      const suivi = new Observateur(() => this.ligne.set(this.mesurer(scene)));
      for (const e of [scene, ...scene.querySelectorAll('h1, app-reseau')]) suivi.observe(e);
      fin.onDestroy(() => suivi.disconnect());
    });
    effect(() => {
      if (!this.aLire() || this.guide.dossiers()) return;
      import('../demande/dossiers').then(
        (m) => {
          const d = this.injecteur.get(m.DossiersService);
          d.demander();
          this.guide.dossiers.set(d);
        },
        // Sans réseau, l'accueil reste celui d'avant : « Reprendre » mène au dossier.
        () => undefined,
      );
    });
  }

  /** Côte à côte, la ligne souligne le titre et file droit jusqu'à la gare, le schéma se calant sur elle ; l'un sous l'autre, elle longe la marge. */
  private mesurer(scene: HTMLElement): { trace: string; x: number; y: number } | null {
    const titre = scene.querySelector<HTMLElement>('h1');
    const bandes = scene.querySelector<HTMLElement>('.bandes');
    const reseau = scene.querySelector<HTMLElement>('app-reseau');
    const gare = scene.querySelector('.gare')?.getBoundingClientRect();
    if (!titre || !bandes || !reseau || !gare) return null;
    const cadre = scene.getBoundingClientRect();
    // La place du schéma sans son calage ni les animations d'entrée, que `offsetTop` ignore.
    let haut = 0;
    for (let e: HTMLElement | null = reseau; e && e !== scene; e = e.offsetParent as HTMLElement | null) haut += e.offsetTop;
    const milieu = gare.top - reseau.getBoundingClientRect().top + gare.height / 2;
    const [xGare, yLibre] = [gare.left - cadre.left, haut + milieu];
    if (bandes.offsetLeft > 0) {
      const [x, sous] = [titre.offsetLeft + 7, titre.offsetTop + titre.offsetHeight + SOUS_TITRE];
      const place = scene.offsetHeight - reseau.offsetHeight - AIR;
      const cale = Math.round(Math.max(AIR, Math.min(place, haut + sous - yLibre)) - haut);
      this.cale.set(cale);
      // Sans assez de place pour se caler, le schéma reste entier et la ligne le rejoint par les bandes.
      const yGare = Math.abs(yLibre + cale - sous) < 1 ? sous : yLibre + cale;
      const tour = bandes.offsetLeft + bandes.offsetWidth / 2 - Math.abs(yGare - sous) / 2;
      return { trace: tracerBranche(x, sous, tour, yGare, xGare + 4), x, y: sous };
    }
    this.cale.set(0);
    const yGare = yLibre;
    const [x, y] = [titre.offsetLeft / 2, titre.offsetTop + SOUS_TITRE];
    const r = Math.min(VIRAGE, xGare - x);
    return { trace: `M${x} ${y}V${yGare - r}Q${x} ${yGare} ${x + r} ${yGare}H${xGare + 4}`, x, y };
  }

  private readonly apercu = lecture(
    () => 'apercu',
    () => this.donnees.apercu(),
  );
  protected readonly etendue = computed(() => {
    const a = donneesDe(this.apercu());
    return a && `${a.universites} universités dans ${a.pays} pays, dont ${a.comparees} aux cours déjà comparés`;
  });

  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');

  protected async telecharger(): Promise<void> {
    this.occupe.set(true);
    try {
      const { TelechargementService } = await import('../demande/telechargement');
      await this.injecteur.get(TelechargementService).tout();
    } catch {
      this.messages.dire('Le fichier n’a pas pu être fait. Vérifie ta connexion, puis réessaie.');
    } finally {
      this.occupe.set(false);
    }
  }

  /** Vrai : une nouvelle demande garde ce qui ne change pas d'une demande à l'autre. */
  protected readonly garde = signal(true);

  protected demander(): void {
    this.garde.set(this.fini() !== null);
    this.dialogue().nativeElement.showModal();
  }

  /** Sans compte, le navigateur ne garde qu'une demande : la nouvelle prend la place de celle-ci. */
  protected recommencer(): void {
    const avant = this.parcours.photo();
    const fichiers = this.fichiers.tous();
    const garde = this.garde();
    if (garde) {
      this.parcours.restaurer(composer(separer(avant).compte, nouvelleDemande([], Date.now())));
      // Le contrat change avec les cours ; le relevé, le CV ou la photo resservent. `contrat/<université>/<n>` : la demande d'un compte.
      this.fichiers.remplacer(Object.fromEntries(Object.entries(fichiers).filter(([cle]) => !/^contrat\/[^/]+$/.test(cle))));
    } else {
      this.parcours.recommencer();
      this.fichiers.remplacer({});
    }
    this.guide.repartir();
    void this.commencer(garde, garde ? 'Nouvelle demande' : 'Choix effacés', () => {
      this.parcours.restaurer(avant);
      this.fichiers.remplacer(fichiers);
    });
  }

  /** Avec un compte, la nouvelle demande s'ajoute : celle-ci reste dans « Mes demandes ». */
  protected creer(): void {
    const annuler = this.compte.creerDemande();
    if (annuler) void this.commencer(true, `Nouvelle demande : ${titres(this.compte.demandes()).get(this.compte.ouverte() ?? '')}`, annuler);
  }

  /** Le profil est déjà fait : on commence par les cours à faire en échange. Sinon, l'accueil offre « Commencer ». */
  private async commencer(profil: boolean, message: string, annuler: () => void): Promise<void> {
    const part = profil && this.parcours.cleGrille() !== null;
    if (part) await this.routeur.navigate(['/grille'], { queryParams: { mode: 'echange' } });
    this.messages.dire(message, () => {
      annuler();
      if (part) void this.routeur.navigate(['/']);
    });
  }
}
