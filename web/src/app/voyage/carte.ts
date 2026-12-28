import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, untracked, viewChild } from '@angular/core';
import { DossiersService } from '../demande/dossiers';
import { MouvementService } from '../mouvement/mouvement';
import { ParcoursService } from '../parcours/parcours';
import { DessinTrajet } from './dessin';
import { echelleEntiere, echelleVoyage, ETROITE, type Geometrie, LARGE, type Point, viser } from './geometrie';
import { type Arret, BILAN } from './plan';
import { type Carte, type Trajet, VoyageService } from './voyage';

/** Les temps du voyage, en ms. */
const COUVRIR = 200;
const REGARDER = 260;
const ROULER = 1250;
const LIRE = 760;
const PLONGER = 420;
/** « Mon trajet » part de la page ouverte et recule jusqu'à montrer tout le plan. */
const RECULER = 700;

const doux = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Le voyage : la caméra suit le train jusqu'au prochain arrêt, puis plonge dans sa page. Un clic, Échap, Entrée ou Espace le
 * termine tout de suite. Le même plan, en entier et avec des liens, est la fenêtre « Mon trajet ».
 */
@Component({
  selector: 'app-voyage',
  imports: [DessinTrajet],
  template: `
    @if (trajet(); as t) {
      <div #couche class="couche" aria-hidden="true" (click)="passer()">
        <app-dessin-trajet #route [g]="g()" [arrets]="arrive() ? t.apres : t.avant" [faites]="t.faites" [enCours]="t.voie" />
        @if (arrive()) {
          <p class="titre">
            <strong>{{ t.titre }}</strong>
          </p>
        }
      </div>
    }
    <dialog #dialogue aria-labelledby="mon-trajet" (close)="voyage.ouvert.set(false)">
      @if (voyage.ouvert()) {
        <div class="tete">
          <div>
            <h2 id="mon-trajet">Mon trajet</h2>
            <p class="petit secondaire">Clique sur un arrêt déjà atteint pour y aller.</p>
          </div>
          <button type="button" class="bouton" (click)="voyage.ouvert.set(false)">Fermer</button>
        </div>
        <div #fenetre class="fenetre">
          <app-dessin-trajet #plan [g]="g()" [arrets]="voyage.arrets()" [faites]="voyage.voies()" [liens]="true" [style.min-height.px]="hauteur()" (ouvre)="ouvrir($event)" />
        </div>
      }
    </dialog>
  `,
  styles: `
    .couche {
      position: fixed;
      inset: 0;
      z-index: 60;
      overflow: hidden;
      background: var(--fond);
      opacity: 0;
      cursor: pointer;
    }

    .couche.part {
      pointer-events: none;
    }

    .couche app-dessin-trajet {
      height: 100%;
    }

    .titre {
      position: absolute;
      inset: 0 0 auto;
      padding: calc(var(--e7) + env(safe-area-inset-top)) var(--marge) 0;
      text-align: center;
      animation: monte var(--d-long) var(--arrivee) backwards;
    }

    .titre strong {
      display: inline-block;
      padding: var(--e3) var(--e5);
      border-radius: var(--r-bloc);
      background: var(--encre);
      color: var(--fond);
      font-size: var(--t-sous-titre);
      line-height: var(--interligne-titre);
    }

    @media (min-width: 48em) {
      .titre strong {
        font-size: var(--t-titre-2);
      }
    }

    dialog {
      position: fixed;
      inset: 0;
      width: 100vw;
      max-width: none;
      height: 100dvh;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      background: var(--fond);
      color: var(--encre);
    }

    dialog[open] {
      display: flex;
      flex-direction: column;
      animation: paraitre var(--d-moyen) var(--entree);
    }

    .tete {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--e4);
      padding: calc(var(--e2) + env(safe-area-inset-top)) var(--marge) var(--e2);
      border-bottom: 1px solid var(--ligne);
      background: var(--surface);
    }

    .fenetre {
      flex: 1;
      display: grid;
      min-height: 0;
      overflow: auto;
    }
  `,
  host: { class: 'ecran-seulement', '(window:resize)': 'recadrer()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarteVoyage implements Carte {
  private readonly document = inject(DOCUMENT);
  private readonly vue = this.document.defaultView;
  private readonly injecteur = inject(Injector);
  private readonly mouvement = inject(MouvementService);
  private readonly parcours = inject(ParcoursService);
  private readonly service = inject(DossiersService);
  protected readonly voyage = inject(VoyageService);

  readonly dossiers = computed(() => {
    const tous = this.service.tous();
    return tous && new Map(tous.map((d) => [d.id, { pretes: d.pretes, total: d.pieces.length, ferme: d.apres !== null }]));
  });

  protected readonly g = signal<Geometrie>(LARGE);
  protected readonly trajet = signal<Trajet | null>(null);
  /** Le train est au prochain arrêt : son titre s'affiche. */
  protected readonly arrive = signal(false);
  protected readonly hauteur = signal(0);

  private readonly couche = viewChild<ElementRef<HTMLElement>>('couche');
  private readonly route = viewChild<DessinTrajet>('route');
  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');
  private readonly fenetre = viewChild<ElementRef<HTMLElement>>('fenetre');
  private readonly plan = viewChild<DessinTrajet>('plan');

  /** Le voyage en cours : le précédent s'arrête quand un autre commence, ou quand on le ferme. */
  private course = 0;
  private presse = false;
  private lu = 0;

  constructor() {
    this.voyage.inscrire(this);
    inject(DestroyRef).onDestroy(() => {
      this.voyage.inscrire(null);
      this.fermer();
    });
    effect(() => {
      const ouvert = this.voyage.ouvert();
      untracked(() => (ouvert ? void this.consulter() : this.dialogue().nativeElement.close?.()));
    });
  }

  async partir(trajet: Trajet): Promise<void> {
    const course = ++this.course;
    this.presse = false;
    this.arrive.set(false);
    this.choisirPlan();
    this.trajet.set(trajet);
    this.document.addEventListener('keydown', this.touche, true);
    await this.affiche();
    const couche = this.couche()?.nativeElement;
    const route = this.route();
    if (!couche || !route) return;
    const { l, h } = route.mesurer();
    const echelle = echelleVoyage(this.g(), l);
    // La caméra suit le train, et recule un peu au milieu du chemin.
    const suivre = (t: number): void => {
      const { x, y } = route.rouler(doux(t));
      const k = echelle * (1 - 0.28 * Math.sin(Math.PI * t));
      route.placer(...viser(this.g(), [x, y], k, l, h), k);
    };
    suivre(0);
    await this.animer(course, COUVRIR, (t) => (couche.style.opacity = String(t)));
    await this.animer(course, REGARDER);
    await this.animer(course, ROULER, suivre);
    if (course !== this.course) return;
    this.arrive.set(true);
    this.lu = this.maintenant();
  }

  async arriver(decouvre: () => void): Promise<void> {
    const course = this.course;
    await this.affiche();
    await this.animer(course, LIRE - (this.maintenant() - this.lu));
    if (course !== this.course) return;
    decouvre();
    const couche = this.couche()?.nativeElement;
    const route = this.route();
    if (couche && route) {
      couche.classList.add('part');
      const arret = this.g().arrets[this.trajet()!.vers];
      const { l, h } = route.mesurer();
      const echelle = echelleVoyage(this.g(), l);
      const debut = viser(this.g(), arret, echelle, l, h);
      await this.animer(course, PLONGER, (t) => {
        const vers = debut.map((d, i) => d + (arret[i] - d) * t) as unknown as Point;
        route.placer(...vers, echelle * (1 + 0.8 * t * t));
        couche.style.opacity = String(1 - Math.max(0, (t - 0.35) / 0.65));
      });
    }
    if (course === this.course) this.fermer();
  }

  fermer(): void {
    this.course++;
    this.document.removeEventListener('keydown', this.touche, true);
    this.trajet.set(null);
  }

  protected passer(): void {
    this.presse = true;
  }

  /** Pendant le voyage, ces touches le terminent, au lieu d'agir sur la page qu'on ne voit pas. */
  private readonly touche = (e: KeyboardEvent): void => {
    if (!['Escape', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.passer();
  };

  /** Les cours et le dossier d'un choix s'ouvrent sur son université ; le plan se ferme quand la page s'ouvre, ou tout de suite si c'est la même. */
  protected ouvrir(a: Arret): void {
    if (a.universite) this.parcours.choisirUniversite(a.universite);
    this.voyage.ouvert.set(false);
  }

  private async consulter(): Promise<void> {
    const course = ++this.course;
    this.presse = false;
    // Où en est chaque dossier demande les cours de chaque choix : seulement si l'étudiant y est rendu.
    if (this.voyage.arrets()[BILAN].etat === 'fait') this.service.demander();
    this.choisirPlan();
    await this.affiche();
    this.dialogue().nativeElement.showModal?.();
    this.dialogue().nativeElement.querySelector<HTMLElement>('.tete button')?.focus();
    const fin = this.cadrer();
    const plan = this.plan();
    if (!plan || !fin) return;
    const ici = this.g().arrets[this.voyage.ici() ?? 0];
    const debut = [...ici, echelleVoyage(this.g(), plan.mesurer().l)];
    if (!this.mouvement.reduit())
      await this.animer(course, RECULER, (t) => {
        const [x, y, k] = debut.map((d, i) => d + (fin[i] - d) * doux(t));
        plan.placer(x, y, k);
      });
    const f = this.fenetre()?.nativeElement;
    f?.querySelector('.ici')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  /** Montre tout le plan ; redonne où est la caméra. */
  private cadrer(): readonly [number, number, number] | null {
    const plan = this.plan();
    const f = this.fenetre()?.nativeElement;
    if (!plan || !f) return null;
    const echelle = echelleEntiere(this.g(), f.clientWidth, f.clientHeight);
    this.hauteur.set(this.g().taille[1] * echelle);
    const vue = [...this.g().centre, echelle] as [number, number, number];
    afterNextRender(
      () => {
        plan.mesurer();
        plan.placer(...vue);
      },
      { injector: this.injecteur },
    );
    return vue;
  }

  protected recadrer(): void {
    this.route()?.mesurer();
    if (!this.voyage.ouvert()) return;
    this.choisirPlan();
    this.cadrer();
  }

  private choisirPlan(): void {
    const { innerWidth: l, innerHeight: h } = this.vue ?? { innerWidth: 0, innerHeight: 0 };
    this.g.set(l < 768 || l < h ? ETROITE : LARGE);
  }

  private maintenant(): number {
    return this.vue?.performance.now() ?? 0;
  }

  private affiche(): Promise<void> {
    return new Promise((ok) => afterNextRender(() => ok(), { injector: this.injecteur }));
  }

  /** Appelle `dessiner` de 0 à 1 pendant `ms` ; d'un coup si la personne passe le voyage, ou si un autre l'a remplacé. */
  private animer(course: number, ms: number, dessiner: (t: number) => void = () => undefined): Promise<void> {
    return new Promise((ok) => {
      const vue = this.vue!;
      const debut = this.maintenant();
      let fini = false;
      const finir = (): void => {
        if (fini) return;
        fini = true;
        clearTimeout(garde);
        if (course === this.course) dessiner(1);
        ok();
      };
      // Un onglet caché ne redessine plus : la minuterie amène quand même à la page.
      const garde = setTimeout(finir, Math.max(0, ms) + 500);
      const image = (): void => {
        const t = this.presse || course !== this.course ? 1 : (this.maintenant() - debut) / ms;
        if (fini) return;
        if (!(t < 1)) return finir();
        dessiner(Math.max(0, t));
        vue.requestAnimationFrame(image);
      };
      image();
    });
  }
}
