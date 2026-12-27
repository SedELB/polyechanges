import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Bulle } from '../commun/bulle';
import type { Universite } from '@shared/mvp';
import { geoCircle, geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { Icone } from '../commun/icone';
import { MouvementService } from '../mouvement/mouvement';
import { ThemeService } from '../theme/theme';
import { VoyageService } from '../voyage/voyage';
import { nomCourt } from '../commun/texte';
import { type Contour, contoursDe, tracer, type Vue } from './contours';
import { DEPART, type Etape, ligneVers, resserrer, troncons, vueDe, zoomLigne } from './route';
import {
  cadrePays,
  centre,
  dansLeCadre,
  etendue,
  type Groupe,
  lieuxDe,
  paysContenant,
  placerNoms,
  produit,
  type Rectangle,
  regrouper,
  type Vecteur,
  versLngLat,
  versVecteur,
} from './geo';

const ZOOM_MIN = 1;
const ZOOM_MAX = 90;
/** À partir de ce zoom, les noms des universités remplacent les ronds. */
const ZOOM_NOMS = 2.6;
/** Les contours détaillés se chargent un peu avant de servir. */
const ZOOM_DETAIL = 1.25;
/** Distance (px) sous laquelle deux endroits forment un seul repère : large vu de loin, serrée une fois les noms affichés. */
const RAYON_LOIN = 44;
const RAYON_PRES = 26;
/** Au-delà, un groupe garde son rond : la pile de noms cacherait la carte. Un même endroit, qu'aucun zoom ne sépare, en montre plus. */
const MAX_NOMS = 8;
const MAX_NOMS_PROCHES = 4;
const LIGNE_NOM = 22;
const MARGE_SPHERE = 22;
/** Un vol dure plus longtemps quand il traverse le monde. */
const DUREE_VOL = 1100;
const DUREE_LOIN = 900;
/**
 * L'arrivée : le globe grandit en faisant un tour sur lui-même, puis un signal part de Montréal et allume les universités à son
 * passage. Ensuite il tourne doucement, sans arrêt ; il s'arrête sous la main, et repart quand on le laisse.
 */
const DUREE_ARRIVEE = 2800;
const TOUR = 360;
const SIGNAL = 1700;
const DUREE_SIGNAL = 1100;
const DUREE_POUSSE = 380;
const DEGRES_PAR_MS = 0.006;
/** Le globe repart après ce temps sans geste ; il prend sa vitesse et la perd en douceur (constante de temps, en ms). */
const REPOS = 2500;
/** La ligne d'une université choisie reste en vue un peu plus longtemps. */
const REPOS_LIGNE = 5000;
const INERTIE = 450;
/** L'espace gardé entre le sommet d'une ligne et le bord du cadre. */
const MARGE_LIGNE = 14;
/** Une ligne se trace depuis Montréal, puis une onde part de l'université. */
const DUREE_LIGNE = 1100;
const DUREE_ONDE = 600;
/** Au-delà de ce zoom, on est trop près pour voir la lumière du globe. */
const ZOOM_LUMIERE = 8;

type Point = [number, number];
type Couleurs = Record<
  'mer' | 'terre' | 'frontiere' | 'primaire' | 'echange' | 'surface' | 'encre' | 'surPrimaire' | 'panneau' | 'bordPanneau' | 'atmosphere' | 'jour' | 'nuit',
  string
>;

/** Une ligne de Montréal à une université ; `debut` : l'instant où elle commence à se tracer. */
interface Ligne {
  id: string;
  etapes: Etape[];
  debut: number;
}

/** Un pays du fond de carte, avec de quoi savoir s'il est à l'écran sans le dessiner. */
interface Pays {
  forme: Feature<Geometry>;
  centre: Point;
  rayon: number;
}

/** Une zone qui répond au clic, dans le dessin courant. */
interface Zone extends Rectangle {
  ids: string[];
  groupe: Groupe;
}

const lisserEntreeSortie = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const lisserArrivee = (t: number): number => 1 - (1 - t) ** 4;
/** Vite au départ, puis de plus en plus lent, sans coup de frein. */
const lisserTour = (t: number): number => Math.sin((t * Math.PI) / 2);
/** Dépasse un peu sa taille, puis s'y pose. */
const lisserPousse = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const borner = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/**
 * Le globe des universités (d3-geo, projection orthographique). Tout est dessiné d'un coup sur une seule toile, au rythme
 * de l'écran : les pays, les nombres et les noms bougent donc toujours ensemble, et rien ne passe par Angular pendant un
 * mouvement. Vu de loin, les universités proches forment un rond avec leur nombre ; de près, leurs noms sont sur la carte.
 */
@Component({
  selector: 'app-globe',
  imports: [Bulle, Icone],
  templateUrl: './globe.html',
  styleUrl: './globe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Globe {
  /** Universités à placer (celles sans coordonnées sont ignorées ici). */
  readonly universites = input.required<readonly Universite[]>();
  /** Université dont la fiche est ouverte : son nom reste affiché. */
  readonly ouverte = input<string | null>(null);
  /** Pays vers lequel tourner et zoomer (code ISO alpha-2). */
  readonly pays = input<string | null>(null);
  /** Les universités choisies pour l'échange : leurs lignes restent ouvertes. */
  readonly choisies = input<readonly string[]>([]);
  /** L'université que le curseur survole dans la liste. */
  readonly visee = input<string | null>(null);
  readonly choix = output<string>();

  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fenetre = this.hote.nativeElement.ownerDocument.defaultView;
  private readonly destruction = inject(DestroyRef);
  private readonly theme = inject(ThemeService);
  private readonly mouvement = inject(MouvementService);
  private readonly voyage = inject(VoyageService);
  private readonly toile = viewChild.required<ElementRef<HTMLCanvasElement>>('toile');

  private readonly fond = signal<Pays[]>([]);
  private readonly fondDetaille = signal<{ nom: string; contours: Contour[] }[]>([]);
  private detailDemande = false;
  protected readonly fondCharge = computed(() => this.fond().length > 0);

  private readonly placees = computed(() => this.universites().filter((u) => u.coordonnees !== null));
  private readonly noms = computed(() => new Map(this.placees().map((u) => [u.id, nomCourt(u.nom)])));
  private readonly lieux = computed(() => {
    const ouverte = this.ouverte();
    // L'université ouverte a son propre repère, jamais caché dans un groupe.
    return lieuxDe(this.placees().filter((u) => u.id !== ouverte).map((u) => ({ id: u.id, ...u.coordonnees! })));
  });
  private readonly repereOuvert = computed<Groupe | null>(() => {
    const u = this.placees().find((x) => x.id === this.ouverte());
    return u ? { ids: [u.id], v: versVecteur(u.coordonnees!.lng, u.coordonnees!.lat), lieux: 1 } : null;
  });
  private readonly paysEnAvant = computed(() => {
    const code = this.pays();
    if (!code) return null;
    const points = this.placees().filter((u) => u.pays === code).map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
    const forme = paysContenant(this.fond().map((p) => p.forme), points);
    return this.fond().find((p) => p.forme === forme) ?? null;
  });

  // L'état du mouvement, hors d'Angular : lu et écrit à chaque image.
  private ctx: CanvasRenderingContext2D | null = null;
  private largeur = 0;
  private hauteur = 0;
  /** Le point du globe face à l'écran. */
  private face: Point = [40, 40];
  private zoom = 1;
  private zoomVoulu = 1;
  /** Le zoom donné par le site pour montrer une fiche : le globe peut le quitter seul, contrairement à celui de la personne. */
  private zoomFiche = 0;
  /** Le point de l'écran qui reste en place pendant un zoom à la molette. */
  private ancre: Point | null = null;
  private vol: { debut: number; duree: number; trajet: (t: number) => Point; de: number; vers: number; recul: number; arrivee?: boolean } | null = null;
  /** Vrai une fois que le globe est entré en scène. */
  private entre = false;
  /** L'instant où le signal part de Montréal ; 0 : les repères sont déjà là. */
  private signal = 0;
  /** Le globe tourne tout seul, à cette vitesse (degrés par ms). */
  private tourneSeul = false;
  private vitesse = 0;
  private repos: ReturnType<typeof setTimeout> | undefined;
  private visible = true;
  /** La ligne de la fiche ouverte, en pointillé, et celles des universités choisies. */
  private projet: Ligne | null = null;
  private prises: Ligne[] = [];
  private instant = 0;
  private elan: Point = [0, 0];
  private image = 0;
  private derniereImage = 0;
  private couleurs: Couleurs | null = null;
  private readonly largeurs = new Map<string, number>();
  private groupes: { zoom: number; lieux: readonly Groupe[]; liste: Groupe[] } | null = null;
  private zones: Zone[] = [];
  private vise: Zone | null = null;
  private readonly projection = geoOrthographic().clipAngle(90).precision(0.4);

  constructor() {
    this.destruction.onDestroy(() => {
      this.fenetre?.cancelAnimationFrame?.(this.image);
      clearTimeout(this.repos);
    });
    void import('world-atlas/countries-110m.json').then((m) => this.fond.set(lirePays(m.default)));
    afterNextRender(() => this.preparer());

    // À chaque pays choisi : tourner et zoomer vers lui ; sans pays, tout voir.
    effect(() => {
      this.placees();
      this.pays();
      untracked(() => this.cadrer());
    });

    effect(() => {
      const u = this.placees().find((x) => x.id === this.ouverte());
      this.choisies();
      untracked(() => {
        this.projet = this.ligne(u, this.projet);
        this.viserOuverte();
      });
    });

    effect(() => {
      const choisies = this.placees().filter((x) => this.choisies().includes(x.id));
      untracked(() => {
        this.prises = choisies.flatMap((u) => this.ligne(u, this.prises.find((l) => l.id === u.id) ?? null) ?? []);
        this.demander();
      });
    });

    // Une université survolée dans la liste ou dont la fiche est ouverte : le globe la garde en vue.
    effect(() => {
      this.visee();
      this.ouverte();
      this.mouvement.reduit();
      untracked(() => this.attendre());
      this.demander();
    });

    effect(() => {
      this.theme.theme();
      this.fond();
      this.fondDetaille();
      this.paysEnAvant();
      this.lieux();
      this.voyage.actif();
      this.couleurs = null;
      untracked(() => this.entrer());
      this.demander();
    });
  }

  /** La ligne jusqu'à `u` : la même si elle est déjà là, sinon une nouvelle qui se trace. */
  private ligne(u: Universite | undefined, avant: Ligne | null): Ligne | null {
    if (!u) return null;
    if (avant?.id === u.id) return avant;
    return { id: u.id, etapes: ligneVers([u.coordonnees!.lng, u.coordonnees!.lat]), debut: this.sansMouvement() ? 0 : this.maintenant() + 200 };
  }

  private maintenant(): number {
    return this.fenetre?.performance?.now() ?? 0;
  }

  /** La première fois, le globe fait un tour en grandissant, ses universités s'allument, puis les lignes se tracent. */
  private entrer(): void {
    if (this.entre || !this.ctx || this.largeur === 0 || !this.fondCharge() || this.voyage.actif()) return;
    this.entre = true;
    if (this.sansMouvement()) return;
    this.poser();
    const [lng, lat] = this.face;
    const debut = this.maintenant();
    const trajet = (t: number): Point => [((lng - TOUR * (1 - t) + 1260) % 360) - 180, lat * (0.35 + 0.65 * t)];
    this.vol = { debut, duree: DUREE_ARRIVEE, trajet, de: 0.3, vers: this.zoom, recul: 0, arrivee: true };
    this.signal = debut + SIGNAL;
    for (const l of [this.projet, ...this.prises]) if (l) l.debut = debut + SIGNAL + 300;
    this.demander();
  }

  protected zoomer(facteur: number): void {
    this.arreter();
    this.ancre = null;
    this.viserZoom(this.zoomVoulu * facteur);
  }

  protected toutVoir(): void {
    this.allerVers(this.face, ZOOM_MIN);
  }

  /** Au début, face aux universités ; ensuite vers le pays choisi, ou de nouveau tout le globe. */
  private cadrer(): void {
    const code = this.pays();
    const points = this.placees()
      .filter((u) => !code || u.pays === code)
      .map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
    if (points.length === 0) return;
    if (code) this.allerVers(centre(points), borner(this.zoomPour(points), ZOOM_NOMS + 0.4, 12));
    else if (this.largeur === 0) this.face = centre(points);
    else this.allerVers(this.face, ZOOM_MIN);
  }

  /** Branche la toile : tout ce qui bouge est écouté directement, sans réveiller Angular. */
  private preparer(): void {
    const toile = this.toile().nativeElement;
    const f = this.fenetre;
    if (!f || !('CanvasRenderingContext2D' in f) || !f.ResizeObserver) return;
    this.ctx = toile.getContext('2d');
    const observateur = new f.ResizeObserver(() => this.mesurer());
    observateur.observe(this.hote.nativeElement);
    // Hors de l'écran, il ne tourne pas : ce serait du travail pour rien.
    const vue = new f.IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.attendre();
    });
    vue.observe(this.hote.nativeElement);
    const { signal: fin, abort } = arret();
    this.destruction.onDestroy(() => {
      observateur.disconnect();
      vue.disconnect();
      abort();
    });
    void f.document.fonts?.ready.then(() => {
      this.largeurs.clear();
      this.demander();
    });

    const pointeurs = new Map<number, Point>();
    let depart: Point = [0, 0];
    let glisse = false;
    let dernier = 0;
    const lieu = (e: PointerEvent | WheelEvent): Point => {
      const r = toile.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    toile.addEventListener(
      'pointerdown',
      (e) => {
        this.arreter();
        this.elan = [0, 0];
        this.zoomVoulu = this.zoom;
        depart = lieu(e);
        glisse = false;
        dernier = e.timeStamp;
        pointeurs.set(e.pointerId, depart);
        toile.setPointerCapture(e.pointerId);
      },
      { signal: fin },
    );
    toile.addEventListener(
      'pointermove',
      (e) => {
        const ici = lieu(e);
        const avant = pointeurs.get(e.pointerId);
        if (!avant) {
          this.attendre();
          this.viser(ici);
          return;
        }
        if (!glisse && Math.hypot(ici[0] - depart[0], ici[1] - depart[1]) < 4) return;
        glisse = true;
        toile.classList.add('tourne');
        pointeurs.set(e.pointerId, ici);
        const autre = [...pointeurs].find(([id]) => id !== e.pointerId)?.[1];
        if (autre) {
          // Deux doigts : le zoom suit leur écart, autour de leur milieu.
          const rapport = Math.hypot(ici[0] - autre[0], ici[1] - autre[1]) / Math.max(1, Math.hypot(avant[0] - autre[0], avant[1] - autre[1]));
          this.zoomerAutour(borner(this.zoom * rapport, ZOOM_MIN, ZOOM_MAX), [(ici[0] + autre[0]) / 2, (ici[1] + autre[1]) / 2]);
          this.zoomVoulu = this.zoom;
        } else {
          const pas = this.enDegres(ici[0] - avant[0], ici[1] - avant[1]);
          this.tourner(pas);
          const ms = Math.max(1, e.timeStamp - dernier);
          this.elan = [0.6 * this.elan[0] + (0.4 * pas[0]) / ms, 0.6 * this.elan[1] + (0.4 * pas[1]) / ms];
        }
        dernier = e.timeStamp;
        this.demander();
      },
      { signal: fin },
    );
    const lacher = (e: PointerEvent) => {
      if (!pointeurs.delete(e.pointerId)) return;
      toile.classList.remove('tourne');
      if (!glisse && e.type === 'pointerup') {
        this.viser(lieu(e));
        if (this.vise) this.activer(this.vise);
      }
      // Un arrêt avant de lâcher, un zoom à deux doigts ou moins de mouvement demandé : pas d'élan.
      if (!glisse || e.timeStamp - dernier > 60 || pointeurs.size > 0 || this.sansMouvement()) this.elan = [0, 0];
      this.attendre();
      this.demander();
    };
    toile.addEventListener('pointerup', lacher, { signal: fin });
    toile.addEventListener('pointercancel', lacher, { signal: fin });
    toile.addEventListener(
      'pointerleave',
      () => {
        this.viser(null);
        this.attendre();
      },
      { signal: fin },
    );
    for (const geste of ['focus', 'blur']) toile.addEventListener(geste, () => this.attendre(), { signal: fin });
    toile.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.arreter();
        this.elan = [0, 0];
        this.ancre = lieu(e);
        const pixels = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
        this.viserZoom(this.zoomVoulu * Math.exp(-borner(pixels, -240, 240) * 0.0022));
      },
      { signal: fin, passive: false },
    );
    toile.addEventListener('keydown', (e) => this.clavier(e), { signal: fin });
    this.mesurer();
  }

  private clavier(e: KeyboardEvent): void {
    const pas = 60;
    const gestes: Record<string, () => void> = {
      ArrowLeft: () => this.tourner(this.enDegres(pas, 0)),
      ArrowRight: () => this.tourner(this.enDegres(-pas, 0)),
      ArrowUp: () => this.tourner(this.enDegres(0, pas)),
      ArrowDown: () => this.tourner(this.enDegres(0, -pas)),
      '+': () => this.zoomer(1.5),
      '=': () => this.zoomer(1.5),
      '-': () => this.zoomer(1 / 1.5),
    };
    const geste = gestes[e.key];
    if (!geste || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    this.arreter();
    geste();
    this.demander();
  }

  private mesurer(): void {
    const { clientWidth, clientHeight } = this.hote.nativeElement;
    const toile = this.toile().nativeElement;
    const densite = Math.min(2, this.fenetre?.devicePixelRatio || 1);
    const premiere = this.largeur === 0 && clientWidth > 0;
    this.largeur = clientWidth;
    this.hauteur = clientHeight;
    toile.width = Math.round(clientWidth * densite);
    toile.height = Math.round(clientHeight * densite);
    this.ctx?.setTransform(densite, 0, 0, densite, 0, 0);
    // Le zoom vers un pays dépend de la taille : la première connue, il se recalcule, sans mouvement.
    if (premiere) {
      if (this.repereOuvert()) this.viserOuverte();
      else if (this.pays()) this.cadrer();
      this.poser();
      this.entrer();
    }
    // Changer la taille efface la toile : redessiner tout de suite évite un éclair blanc.
    this.dessiner();
  }

  /** Rayon de la sphère à l'écran, en px. */
  private get rayon(): number {
    return Math.max(1, Math.min(this.largeur, this.hauteur) / 2 - MARGE_SPHERE) * this.zoom;
  }

  private sansMouvement(): boolean {
    return this.mouvement.reduit();
  }

  /** Un déplacement à l'écran, en degrés : le point saisi reste sous le curseur, aussi loin de l'équateur. */
  private enDegres(dx: number, dy: number): Point {
    const degres = 180 / (Math.PI * this.rayon);
    return [(-dx * degres) / Math.max(0.25, Math.cos((this.face[1] * Math.PI) / 180)), dy * degres];
  }

  private tourner([dLng, dLat]: Point): void {
    this.face = [((this.face[0] + dLng + 540) % 360) - 180, borner(this.face[1] + dLat, -85, 85)];
  }

  private viserZoom(zoom: number): void {
    this.zoomVoulu = borner(zoom, ZOOM_MIN, ZOOM_MAX);
    if (this.sansMouvement()) this.zoomerAutour(this.zoomVoulu, this.ancre);
    this.demander();
  }

  /** Change le zoom en gardant le même endroit du globe sous `ancre`. */
  private zoomerAutour(zoom: number, ancre: Point | null): void {
    const avant = ancre && this.placer().invert?.(ancre);
    this.zoom = zoom;
    if (!avant || !ancre) return;
    const apres = this.placer().invert?.(ancre);
    if (![...avant, ...(apres ?? [Number.NaN])].every(Number.isFinite) || !apres) return;
    const dLng = ((avant[0] - apres[0] + 540) % 360) - 180;
    if (Math.abs(dLng) < 40) this.tourner([dLng, avant[1] - apres[1]]);
  }

  private placer() {
    const { largeur: l, hauteur: h } = this;
    return this.projection
      .scale(this.rayon)
      .translate([l / 2, h / 2])
      .rotate([-this.face[0], -this.face[1]])
      .clipExtent([
        [-20, -20],
        [l + 20, h + 20],
      ]);
  }

  /** Tourne vers l'université ouverte : choisie, on voit toute sa ligne ; sinon, on s'approche assez pour la situer. */
  private viserOuverte(): void {
    const u = this.placees().find((x) => x.id === this.ouverte());
    if (!u) return;
    const lieu: Point = [u.coordonnees!.lng, u.coordonnees!.lat];
    if (!this.choisies().includes(u.id)) {
      this.zoomFiche = Math.max(this.zoom, ZOOM_NOMS + 1);
      this.allerVers(lieu, this.zoomFiche);
      return;
    }
    const vue = vueDe(lieu);
    const [l, h] = [this.largeur / 2 - MARGE_LIGNE, this.hauteur / 2 - MARGE_LIGNE];
    this.zoomFiche = this.largeur === 0 ? ZOOM_MIN : zoomLigne(ligneVers(lieu), vue, this.rayon / this.zoom, l, h);
    this.allerVers(vue, this.zoomFiche);
  }

  /** La personne prend la main : ce que le globe faisait seul s'arrête là. */
  private arreter(): void {
    this.vol = null;
    this.vitesse = 0;
    this.signal = 0;
    this.attendre();
  }

  /** Le globe s'arrête, puis repart quand on l'a laissé un moment. */
  private attendre(): void {
    this.tourneSeul = false;
    clearTimeout(this.repos);
    this.repos = setTimeout(() => {
      if (this.vol) this.attendre();
      else if (this.libre()) {
        // On recule d'abord : on tourne en voyant tout le globe.
        if (this.zoomVoulu >= ZOOM_DETAIL) this.allerVers(this.face, ZOOM_MIN);
        this.tourneSeul = true;
        this.demander();
      }
    }, this.ouverte() ? REPOS_LIGNE : REPOS);
  }

  /** Rien ne retient le globe : ni une université à découvrir ou un pays, ni un zoom voulu, ni le curseur ou le clavier. */
  private libre(): boolean {
    const toile = this.toile().nativeElement;
    const ouverte = this.ouverte();
    return (
      this.entre && this.visible && !this.sansMouvement() && (!ouverte || this.choisies().includes(ouverte)) && !this.pays() && !this.visee() && !this.vise &&
      (this.zoomVoulu < ZOOM_DETAIL || this.zoomVoulu === this.zoomFiche) && !toile.classList.contains('tourne') && !toile.matches(':focus-visible')
    );
  }

  /** Tourne et zoome vers `cible` ; d'un coup si l'utilisateur préfère moins de mouvement. */
  private allerVers(cible: Point, zoom: number): void {
    this.elan = [0, 0];
    this.ancre = null;
    this.vitesse = 0;
    this.attendre();
    this.zoomVoulu = zoom;
    if (!this.ctx || this.sansMouvement()) {
      this.vol = null;
      this.face = cible;
      this.zoom = zoom;
    } else {
      const loin = geoDistance(this.face, cible) / Math.PI;
      // Un long vol prend un peu de hauteur, pour qu'on voie où l'on va.
      this.vol = {
        debut: this.maintenant(),
        duree: DUREE_VOL + DUREE_LOIN * loin,
        trajet: geoInterpolate(this.face, cible),
        de: this.zoom,
        vers: zoom,
        recul: 0.6 * loin,
      };
    }
    this.demander();
  }

  /** Termine le vol en cours d'un coup. */
  private poser(): void {
    if (!this.vol) return;
    this.face = this.vol.trajet(1);
    this.zoom = this.zoomVoulu = this.vol.vers;
    this.vol = null;
  }

  /** Ouvre la fiche d'une université, ou s'approche d'un groupe jusqu'à le séparer. */
  private activer(z: Zone): void {
    if (z.ids.length === 1) {
      this.choix.emit(z.ids[0]);
      return;
    }
    const points = this.placees()
      .filter((u) => z.ids.includes(u.id))
      .map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
    this.allerVers(versLngLat(z.groupe.v), borner(this.zoomPour(points), Math.max(ZOOM_NOMS + 0.4, this.zoom * 1.8), ZOOM_MAX));
  }

  /** Le zoom où des points occupent un peu plus de la moitié de la carte. */
  private zoomPour(points: readonly Point[]): number {
    const cote = Math.min(this.largeur, this.hauteur);
    return cote === 0 ? ZOOM_NOMS : (cote * 0.55) / ((this.rayon / this.zoom) * Math.max(etendue(points), 1e-3));
  }

  /** Ce qui est sous le curseur : son nom s'affiche, et le curseur change. */
  private viser(p: Point | null): void {
    const vise = p ? ([...this.zones].reverse().find((z) => p[0] >= z.x && p[0] <= z.x + z.l && p[1] >= z.y && p[1] <= z.y + z.h) ?? null) : null;
    if (vise?.ids.join() === this.vise?.ids.join()) return;
    this.vise = vise;
    this.toile().nativeElement.classList.toggle('vise', vise !== null);
    this.demander();
  }

  /** Demande une image de plus, une seule à la fois. */
  private demander(): void {
    if (this.image || !this.ctx) return;
    this.image = this.fenetre!.requestAnimationFrame((t) => {
      this.image = 0;
      const encore = this.avancer(t);
      this.dessiner();
      this.derniereImage = encore ? t : 0;
      if (encore) this.demander();
    });
  }

  /** Une image de plus ; vrai si quelque chose bouge encore. */
  private avancer(t: number): boolean {
    this.instant = t;
    const trace = [this.projet, ...this.prises].some((l) => l && l.debut > 0 && t < l.debut + DUREE_LIGNE + DUREE_ONDE);
    const allume = this.signal > 0 && t < this.signal + DUREE_SIGNAL + DUREE_POUSSE;
    if (!allume && t > this.signal) this.signal = 0;
    return this.bouger(t) || trace || allume;
  }

  /** Avance le mouvement en cours ; vrai s'il n'est pas fini. */
  private bouger(t: number): boolean {
    const dt = this.derniereImage ? Math.min(50, t - this.derniereImage) : 16;
    if (this.vol) {
      const { debut, duree, trajet, de, vers, recul, arrivee } = this.vol;
      const p = borner((t - debut) / duree, 0, 1);
      const e = arrivee ? lisserTour(p) : lisserEntreeSortie(p);
      this.face = trajet(e);
      const zoom = de * (vers / de) ** (arrivee ? lisserArrivee(Math.min(1, 2 * p)) : e);
      this.zoom = recul ? Math.max(Math.min(de, vers), zoom * (1 - recul * Math.sin(Math.PI * e))) : zoom;
      if (p < 1) return true;
      this.vol = null;
      if (arrivee) this.tourneSeul = !this.ouverte() && this.libre();
      return this.tourneSeul;
    }
    this.vitesse += ((this.tourneSeul ? DEGRES_PAR_MS : 0) - this.vitesse) * (1 - Math.exp(-dt / INERTIE));
    if (!this.tourneSeul && this.vitesse < DEGRES_PAR_MS / 40) this.vitesse = 0;
    let encore = this.vitesse > 0;
    if (encore) this.tourner([this.vitesse * dt, 0]);
    if (Math.abs(this.zoomVoulu / this.zoom - 1) > 0.002) {
      this.zoomerAutour(this.zoom * (this.zoomVoulu / this.zoom) ** (1 - Math.exp(-dt / 70)), this.ancre);
      encore = true;
    } else this.zoom = this.zoomVoulu;
    const [vx, vy] = this.elan;
    if (Math.hypot(vx, vy) * this.rayon > 1 && !this.toile().nativeElement.classList.contains('tourne')) {
      this.tourner([vx * dt, vy * dt]);
      const frein = Math.exp(-dt / 260);
      this.elan = [vx * frein, vy * frein];
      encore = true;
    }
    return encore;
  }

  /** Les couleurs du thème, telles que le navigateur les calcule ; un élément neuf par couleur, pour qu'aucune transition ne s'en mêle. */
  private lireCouleurs(): Couleurs {
    const hote = this.hote.nativeElement;
    const lire = (jeton: string): string => {
      const temoin = hote.ownerDocument.createElement('span');
      temoin.style.color = `var(--${jeton})`;
      hote.append(temoin);
      const { color } = this.fenetre!.getComputedStyle(temoin);
      temoin.remove();
      return color;
    };
    return {
      mer: lire('mer'),
      terre: lire('terre'),
      frontiere: lire('frontiere'),
      primaire: lire('primaire'),
      echange: lire('echange'),
      surface: lire('surface'),
      encre: lire('encre'),
      surPrimaire: lire('sur-primaire'),
      atmosphere: lire('atmosphere'),
      jour: lire('jour'),
      nuit: lire('nuit'),
      panneau: lire('panneau'),
      bordPanneau: lire('bord-panneau'),
    };
  }

  /** Une image complète : la mer, les terres, puis les repères. */
  private dessiner(): void {
    const { ctx, largeur: l, hauteur: h } = this;
    if (!ctx || l === 0 || h === 0) return;
    const c = (this.couleurs ??= this.lireCouleurs());
    const projection = this.placer();
    const chemin = geoPath(projection, ctx);
    const r = this.rayon;
    ctx.clearRect(0, 0, l, h);
    ctx.globalAlpha = 1;

    const lumiere = borner((ZOOM_LUMIERE - this.zoom) / 4, 0, 1);
    if (lumiere > 0) this.eclairer(ctx, [l / 2, h / 2, r, l / 2, h / 2, r + MARGE_SPHERE], [[0, c.atmosphere], [1, transparent(c.atmosphere)]], lumiere);
    this.dessinerLignes(ctx, c, false);

    ctx.fillStyle = c.mer;
    ctx.beginPath();
    ctx.arc(l / 2, h / 2, r, 0, 2 * Math.PI);
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (this.zoom < 6) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = c.frontiere;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      chemin(QUADRILLAGE);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.zoom > ZOOM_DETAIL) this.demanderDetail();
    const { terres, enAvant } = this.traces(ctx);
    ctx.fillStyle = c.terre;
    ctx.strokeStyle = c.frontiere;
    ctx.lineWidth = this.zoom > ZOOM_NOMS ? 1 : 0.7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    terres();
    ctx.fill();
    ctx.stroke();
    if (enAvant) {
      ctx.beginPath();
      enAvant();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = c.primaire;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (lumiere > 0) {
      // Le jour vient du haut à gauche ; l'autre bord passe dans l'ombre.
      const [x, y] = [l / 2 - 0.4 * r, h / 2 - 0.5 * r];
      this.eclairer(ctx, [x, y, 0, x, y, 0.9 * r], [[0, c.jour], [1, transparent(c.jour)]], lumiere);
      this.eclairer(ctx, [x, y, 0.75 * r, x, y, 1.75 * r], [[0, transparent(c.nuit)], [1, c.nuit]], lumiere);
    }
    ctx.restore();

    ctx.strokeStyle = c.frontiere;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(l / 2, h / 2, r, 0, 2 * Math.PI);
    ctx.stroke();

    this.dessinerSignal(ctx, c);
    this.dessinerLignes(ctx, c, true);
    this.dessinerReperes(ctx, c);
  }

  /** Le signal : un cercle qui s'éloigne de Montréal sur le globe, et s'efface. */
  private dessinerSignal(ctx: CanvasRenderingContext2D, c: Couleurs): void {
    const p = (this.instant - this.signal) / DUREE_SIGNAL;
    if (this.signal === 0 || p <= 0 || p >= 1) return;
    ctx.globalAlpha = 0.7 * (1 - p);
    ctx.strokeStyle = c.echange;
    ctx.lineWidth = 3;
    ctx.beginPath();
    geoPath(this.projection, ctx)(geoCircle().center(DEPART).radius(Math.max(0.5, 180 * p))());
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** La taille d'un repère pendant l'arrivée : 0 avant que le signal l'atteigne, 1 une fois posé. */
  private pousse(v: Vecteur): number {
    if (this.signal === 0) return 1;
    const atteint = this.signal + (geoDistance(DEPART, versLngLat(v)) / Math.PI) * DUREE_SIGNAL;
    const p = borner((this.instant - atteint) / DUREE_POUSSE, 0, 1);
    return p === 0 ? 0 : lisserPousse(p);
  }

  /** Un dégradé rond sur toute la toile. */
  private eclairer(ctx: CanvasRenderingContext2D, cercles: [number, number, number, number, number, number], teintes: [number, string][], force: number): void {
    const degrade = ctx.createRadialGradient(...cercles);
    for (const [ou, couleur] of teintes) degrade.addColorStop(ou, couleur);
    ctx.globalAlpha = force;
    ctx.fillStyle = degrade;
    ctx.fillRect(0, 0, this.largeur, this.hauteur);
    ctx.globalAlpha = 1;
  }

  /**
   * Les lignes de l'échange : en pointillé vers la fiche ouverte, pleine vers les universités choisies. Ce qui est de l'autre
   * côté du globe se dessine avant lui, donc derrière.
   */
  private dessinerLignes(ctx: CanvasRenderingContext2D, c: Couleurs, devant: boolean): void {
    const { largeur: l, hauteur: h } = this;
    const face = versVecteur(...this.face);
    const auSol = ({ lngLat, hauteur }: Etape) => {
      const [x, y] = this.projection(lngLat) ?? [l / 2, h / 2];
      return { dx: x - l / 2, dy: y - h / 2, hauteur };
    };
    // Vue de loin, une ligne se rapproche du sol plutôt que de sortir du cadre ; de près, elle peut en sortir comme la carte.
    const libre = borner((this.zoom - 1) / 0.6, 0, 1);
    const reste = (ligne: Ligne): number => libre + (1 - libre) * resserrer(ligne.etapes.map(auSol), l / 2 - MARGE_LIGNE, h / 2 - MARGE_LIGNE);
    const part = (ligne: Ligne) => (ligne.debut === 0 ? 1 : lisserEntreeSortie(borner((this.instant - ligne.debut) / DUREE_LIGNE, 0, 1)));
    const { projet, prises } = this;
    const lignes = [
      projet && !prises.some((l) => l.id === projet.id && part(l) === 1) && { ligne: projet, pleine: false },
      ...prises.map((ligne) => ({ ligne, pleine: true })),
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const x of lignes) {
      if (!x) continue;
      const p = part(x.ligne);
      if (p === 0) continue;
      const haut = reste(x.ligne);
      const aLEcran = (e: Etape): Point => {
        const { dx, dy, hauteur } = auSol(e);
        const k = 1 + (hauteur - 1) * haut;
        return [l / 2 + dx * k, h / 2 + dy * k];
      };
      const bouts = troncons(x.ligne.etapes, face, p, devant).map((b) => b.map(aLEcran));
      const tracer = () => {
        ctx.beginPath();
        for (const [premier, ...reste] of bouts) {
          ctx.moveTo(...premier);
          for (const q of reste) ctx.lineTo(...q);
        }
        ctx.stroke();
      };
      // Un liseré la détache de la carte.
      ctx.strokeStyle = c.surface;
      ctx.lineWidth = x.pleine ? 7 : 5;
      tracer();
      ctx.strokeStyle = c.echange;
      ctx.lineWidth = x.pleine ? 4 : 2.5;
      ctx.setLineDash(x.pleine ? [] : [1, 6]);
      tracer();
      ctx.setLineDash([]);
      if (!devant) continue;
      const tete = x.ligne.etapes[Math.ceil(p * (x.ligne.etapes.length - 1))];
      if (p < 1 && produit(tete.v, face) >= 0) this.point(ctx, ...aLEcran(tete), 5, c.echange, c.surface);
      // L'arrivée : une onde part de l'université.
      const onde = (this.instant - x.ligne.debut - DUREE_LIGNE) / DUREE_ONDE;
      if (x.ligne.debut > 0 && onde > 0 && onde < 1 && produit(tete.v, face) >= 0) {
        ctx.globalAlpha = 0.6 * (1 - onde);
        ctx.beginPath();
        ctx.arc(...aLEcran(tete), 8 + 26 * lisserArrivee(onde), 0, 2 * Math.PI);
        ctx.lineWidth = 4;
        ctx.strokeStyle = c.echange;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    if (devant && (projet || prises.length > 0) && produit(versVecteur(...DEPART), face) > 0) {
      const [x, y] = this.projection(DEPART) ?? [-20, -20];
      this.point(ctx, x, y, 5, c.surface, c.echange, 3);
    }
  }

  /** Comment tracer les terres, et le pays choisi : contours simples de loin, détaillés dès que le bord du globe sort de l'écran. */
  private traces(ctx: CanvasRenderingContext2D): { terres: () => void; enAvant: (() => void) | null } {
    const { largeur: l, hauteur: h, rayon } = this;
    const demi = Math.hypot(l, h) / 2;
    const choisi = this.paysEnAvant()?.forme;
    const nom = choisi && nomDe(choisi);
    const face = versVecteur(...this.face);
    if (rayon > demi && this.fondDetaille().length > 0) {
      const vue: Vue = {
        face,
        lng: (this.face[0] * Math.PI) / 180,
        lat: (this.face[1] * Math.PI) / 180,
        rayon,
        angle: Math.asin(demi / rayon),
        x: l / 2,
        y: h / 2,
      };
      const detail = this.fondDetaille();
      const pays = detail.find((p) => p.nom === nom);
      return {
        terres: () => detail.forEach((p) => p.contours.forEach((c) => tracer(ctx, c, vue))),
        enAvant: pays ? () => pays.contours.forEach((c) => tracer(ctx, c, vue)) : null,
      };
    }
    const chemin = geoPath(this.projection, ctx);
    const visibles = this.fond().filter((p) => geoDistance(p.centre, this.face) < p.rayon + Math.PI / 2);
    return { terres: () => visibles.forEach((p) => chemin(p.forme)), enAvant: choisi ? () => chemin(choisi) : null };
  }

  private demanderDetail(): void {
    if (this.detailDemande) return;
    this.detailDemande = true;
    void import('world-atlas/countries-50m.json').then((m) => 
      this.fondDetaille.set(lireFormes(m.default).map((f) => ({ nom: nomDe(f), contours: contoursDe(f) }))),
    );
  }

  /** Les groupes ne changent qu'avec le zoom, par petits paliers : ils ne clignotent pas pendant un mouvement. */
  private groupesCourants(): Groupe[] {
    const lieux = this.lieux();
    const palier = 1.08 ** Math.round(Math.log(this.zoom) / Math.log(1.08));
    if (this.groupes?.zoom !== palier || this.groupes.lieux !== lieux) {
      const seuil = (palier >= ZOOM_NOMS ? RAYON_PRES : RAYON_LOIN) / ((this.rayon / this.zoom) * palier);
      this.groupes = { zoom: palier, lieux, liste: regrouper(lieux, seuil) };
    }
    return this.groupes.liste;
  }

  private dessinerReperes(ctx: CanvasRenderingContext2D, c: Couleurs): void {
    const { largeur: l, hauteur: h } = this;
    const face = versVecteur(...this.face);
    const ouvert = this.repereOuvert();
    const projeter = (g: Groupe): { g: Groupe; x: number; y: number; clarte: number } | null => {
      const devant = produit(g.v, face);
      // Un repère s'efface en arrivant au bord du globe, au lieu de disparaître d'un coup.
      const clarte = borner(devant / 0.12, 0, 1);
      if (clarte === 0) return null;
      const [x, y] = this.projection(versLngLat(g.v)) ?? [-1, -1];
      return x < 0 || y < 0 || x > l || y > h ? null : { g, x, y, clarte };
    };
    const reperes = this.groupesCourants().flatMap((g) => projeter(g) ?? []);
    const pres = this.zoom >= ZOOM_NOMS;
    const nommable = (g: Groupe) => pres && g.ids.length <= (g.lieux === 1 ? MAX_NOMS : MAX_NOMS_PROCHES);
    ctx.font = POLICE;
    ctx.textBaseline = 'middle';

    const cadre = (x: number, y: number, rayon: number): Rectangle => ({ x: x - rayon, y: y - rayon, l: 2 * rayon, h: 2 * rayon });
    const demande = ({ g, x, y }: { g: Groupe; x: number; y: number }) => ({
      cle: g.ids.join(),
      x,
      y,
      l: Math.max(...g.ids.map((id) => this.largeurNom(ctx, id))) + 16,
      h: g.ids.length * LIGNE_NOM + 4,
    });
    const placeOuverte = ouvert && projeter(ouvert);
    // Les noms seuls d'abord : plus de repères trouvent leur place.
    const aNommer = reperes.filter((p) => nommable(p.g) && p.clarte === 1).sort((a, b) => a.g.ids.length - b.g.ids.length);
    const pris = reperes.map((p) => ({ ...cadre(p.x, p.y, rayonRond(p.g)), cle: p.g.ids.join() }));
    const places = placerNoms(
      [...(placeOuverte ? [demande(placeOuverte)] : []), ...aNommer.map(demande)],
      placeOuverte ? [...pris, { ...cadre(placeOuverte.x, placeOuverte.y, 9), cle: placeOuverte.g.ids.join() }] : pris,
      10,
    );

    this.zones = [];
    const noms: { p: { g: Groupe; clarte: number }; r: Rectangle }[] = [];
    for (const p of reperes) {
      const { g, x, y, clarte } = p;
      const taille = this.pousse(g.v);
      if (taille === 0) continue;
      const r = places.get(g.ids.join());
      ctx.globalAlpha = clarte;
      const survole = this.vise?.groupe.ids.join() === g.ids.join();
      if (r || (g.ids.length === 1 && !survole)) {
        this.point(ctx, x, y, (r ? 4 : 6) * taille, c.echange, c.surface);
      } else {
        const rayon = rayonRond(g) + (survole ? 2 : 0);
        this.point(ctx, x, y, (g.ids.length === 1 ? 8 : rayon) * taille, c.echange, c.surface);
        if (g.ids.length > 1 && taille > 0.6) {
          ctx.fillStyle = c.surPrimaire;
          ctx.textAlign = 'center';
          ctx.fillText(String(g.ids.length), x, y + 1);
        }
      }
      if (clarte > 0.5) this.zones.push({ ...cadre(x, y, Math.max(16, rayonRond(g))), ids: g.ids, groupe: g });
      if (r) noms.push({ p, r });
    }
    ctx.globalAlpha = 1;
    for (const { p, r } of noms) this.pile(ctx, c, p.g, r, p.g.ids, true);

    if (placeOuverte) {
      const aCote = places.get(placeOuverte.g.ids.join()) ?? { ...demande(placeOuverte), x: placeOuverte.x + 12, y: placeOuverte.y - LIGNE_NOM / 2 - 2 };
      const r = dansLeCadre(aCote, placeOuverte.y, l);
      ctx.globalAlpha = placeOuverte.clarte;
      this.point(ctx, placeOuverte.x, placeOuverte.y, 8, c.primaire, c.surface);
      this.bulle(ctx, c.primaire, c.primaire, r);
      this.ecrireNom(ctx, c.surPrimaire, placeOuverte.g.ids[0], r.x + 8, r.y + 2 + LIGNE_NOM / 2);
      ctx.globalAlpha = 1;
    }

    // L'université survolée dans la liste se repère sur le globe.
    const visee = this.visee();
    const ici = visee && [...reperes, ...(placeOuverte ? [placeOuverte] : [])].find((p) => p.g.ids.includes(visee));
    if (ici) {
      ctx.beginPath();
      ctx.arc(ici.x, ici.y, rayonRond(ici.g) + 7, 0, 2 * Math.PI);
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.primaire;
      ctx.stroke();
    }

    // Le repère survolé dit ce qu'il contient.
    const v = this.vise && reperes.find((p) => p.g.ids.join() === this.vise!.groupe.ids.join());
    if (v && !places.has(v.g.ids.join())) {
      const montres = v.g.ids.slice(0, v.g.ids.length > MAX_NOMS ? MAX_NOMS - 1 : MAX_NOMS);
      const reste = v.g.ids.length - montres.length;
      const large = Math.max(...montres.map((id) => this.largeurNom(ctx, id))) + 16;
      const haut = (montres.length + (reste > 0 ? 1 : 0)) * LIGNE_NOM + 4;
      const x = v.x + 20 + large > l ? v.x - 20 - large : v.x + 20;
      const r = { x: Math.max(4, x), y: borner(v.y - haut / 2, 4, Math.max(4, h - haut - 4)), l: large, h: haut };
      this.pile(ctx, c, v.g, r, montres, false);
      if (reste > 0) {
        ctx.fillStyle = c.encre;
        ctx.fillText(`et ${reste} autres`, r.x + 8, r.y + haut - LIGNE_NOM / 2);
      }
    }
  }

  private largeurNom(ctx: CanvasRenderingContext2D, id: string): number {
    const connue = this.largeurs.get(id);
    if (connue !== undefined) return connue;
    const l = Math.ceil(ctx.measureText(this.noms().get(id) ?? id).width);
    this.largeurs.set(id, l);
    return l;
  }

  private point(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, couleur: string, bord: string, trait = 2): void {
    ctx.beginPath();
    ctx.arc(x, y, rayon, 0, 2 * Math.PI);
    ctx.fillStyle = couleur;
    ctx.fill();
    ctx.lineWidth = trait;
    ctx.strokeStyle = bord;
    ctx.stroke();
  }

  private bulle(ctx: CanvasRenderingContext2D, fond: string, bord: string, r: Rectangle): void {
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.l, r.h, 8);
    ctx.fillStyle = fond;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = bord;
    ctx.stroke();
  }

  private ecrireNom(ctx: CanvasRenderingContext2D, couleur: string, id: string, x: number, y: number): void {
    ctx.textAlign = 'left';
    ctx.fillStyle = couleur;
    ctx.fillText(this.noms().get(id) ?? id, x, y + 1);
  }

  /** Les noms des universités d'un endroit, l'un sous l'autre ; chacun s'ouvre au clic. */
  private pile(ctx: CanvasRenderingContext2D, c: Couleurs, groupe: Groupe, r: Rectangle, ids: readonly string[], cliquable: boolean): void {
    this.bulle(ctx, c.panneau, c.bordPanneau, r);
    ids.forEach((id, i) => {
      const y = r.y + 2 + i * LIGNE_NOM;
      const survole = cliquable && this.vise?.ids.length === 1 && this.vise.ids[0] === id;
      if (survole) {
        ctx.beginPath();
        ctx.roundRect(r.x + 2, y, r.l - 4, LIGNE_NOM, 6);
        ctx.fillStyle = c.echange;
        ctx.fill();
      }
      this.ecrireNom(ctx, survole ? c.surPrimaire : c.encre, id, r.x + 8, y + LIGNE_NOM / 2);
      if (cliquable) this.zones.push({ x: r.x, y, l: r.l, h: LIGNE_NOM, ids: [id], groupe });
    });
  }
}

const POLICE = "600 13px 'Archivo Variable', system-ui, sans-serif";
const QUADRILLAGE = geoGraticule10();
/** La même couleur, transparente : un dégradé vers `transparent` passerait par le gris. */
const transparent = (couleur: string): string => couleur.replace(/,?\s*[\d.]+\)$/, (fin) => (fin.startsWith(',') ? ', 0)' : ' 0)'));
const rayonRond = (g: Groupe): number => (g.ids.length === 1 ? 6 : g.ids.length < 10 ? 13 : 16);

const nomDe = (f: Feature<Geometry>): string => String(f.properties?.['name'] ?? '');

function lireFormes(donnees: unknown): Feature<Geometry>[] {
  const monde = donnees as Topology<{ countries: GeometryCollection }>;
  return feature(monde, monde.objects.countries).features as Feature<Geometry>[];
}

function lirePays(donnees: unknown): Pays[] {
  return lireFormes(donnees).map((forme) => {
    const { centre: milieu, etendue: taille } = cadrePays(forme);
    return { forme, centre: milieu, rayon: Math.min(Math.PI, taille) };
  });
}

/** Un seul geste pour débrancher tous les écouteurs. */
function arret(): { signal: AbortSignal; abort: () => void } {
  const c = new AbortController();
  return { signal: c.signal, abort: () => c.abort() };
}
