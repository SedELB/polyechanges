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
} from '@angular/core';
import type { Universite } from '@shared/mvp';
import { geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { cadrePays, centre, estVisible, etendue, type Groupe, paysContenant, regrouper } from './geo';

const ZOOM_MIN = 1;
const ZOOM_MAX = 120;
/** Distance (px) sous laquelle deux universités forment un seul marqueur. */
const RAYON_GROUPE = 44;
const DUREE_ANIMATION = 400;

type Point = [number, number];

/**
 * Globe vectoriel épuré (d3-geo, projection orthographique) : pays en aplats, traits fins. Rotation à la souris et
 * au doigt, zoom (molette, pincement, boutons, clavier) ; universités proches regroupées en un marqueur qui porte le
 * nombre, séparées au zoom.
 */
@Component({
  selector: 'app-globe',
  templateUrl: './globe.html',
  styleUrl: './globe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Globe {
  /** Universités à placer (celles sans coordonnées sont ignorées ici). */
  readonly universites = input.required<Universite[]>();
  /** Université dont la fiche est ouverte (marqueur mis en avant). */
  readonly ouverte = input<string | null>(null);
  /** Pays vers lequel tourner et zoomer (code ISO alpha-2). */
  readonly pays = input<string | null>(null);
  readonly choix = output<string>();

  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fenetre = this.hote.nativeElement.ownerDocument.defaultView;
  private readonly destruction = inject(DestroyRef);

  protected readonly taille = signal(320);
  protected readonly rotation = signal<Point>([-127.5, -36]);
  protected readonly zoom = signal(1);
  private readonly fond = signal<Feature<Geometry>[]>([]);
  protected readonly fondCharge = computed(() => this.fond().length > 0);

  private readonly placees = computed(() => this.universites().filter((u) => u.coordonnees !== null));
  protected readonly paysMisEnAvant = computed(() => {
    const code = this.pays();
    if (!code) return null;
    const points = this.placees()
      .filter((u) => u.pays === code)
      .map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
    return paysContenant(this.fond(), points);
  });

  private readonly projection = computed(() => {
    const t = this.taille();
    return geoOrthographic()
      .translate([t / 2, t / 2])
      .scale((t / 2 - 2) * this.zoom())
      .rotate(this.rotation())
      .clipAngle(90)
      .precision(0.3);
  });

  protected readonly chemins = computed(() => {
    const chemin = geoPath(this.projection());
    const enAvant = this.paysMisEnAvant();
    return {
      sphere: chemin({ type: 'Sphere' }) ?? '',
      pays: this.fond().map((f) => ({ d: chemin(f) ?? '', enAvant: f === enAvant })),
    };
  });

  protected readonly groupes = computed<(Groupe & { libelle: string })[]>(() => {
    const p = this.projection();
    const rot = this.rotation();
    const taille = this.taille();
    const noms = new Map(this.placees().map((u) => [u.id, u.nom]));
    const points = this.placees()
      .filter((u) => estVisible(rot, u.coordonnees!.lng, u.coordonnees!.lat))
      .map((u) => {
        const [x, y] = p([u.coordonnees!.lng, u.coordonnees!.lat]) ?? [-1e9, -1e9];
        return { id: u.id, x, y };
      })
      // Hors du cadre (zoom) : pas de marqueur, pour ne pas en atteindre un invisible au clavier.
      .filter(({ x, y }) => x >= 0 && y >= 0 && x <= taille && y <= taille);
    return regrouper(points, RAYON_GROUPE).map((g) => ({
      ...g,
      libelle:
        g.ids.length === 1
          ? `${noms.get(g.ids[0])} : ouvrir la fiche`
          : `${g.ids.length} universités (${g.ids.map((id) => noms.get(id)).join(', ')}) : zoomer pour les séparer`,
    }));
  });

  private readonly pointeurs = new Map<number, { x: number; y: number; depart: { x: number; y: number } }>();
  private capture = false;
  private animation = 0;

  constructor() {
    this.destruction.onDestroy(() => this.arreterAnimation());
    void import('world-atlas/countries-110m.json').then((m) => {
      const monde = m.default as unknown as Topology<{ countries: GeometryCollection }>;
      const collection = feature(monde, monde.objects.countries);
      this.fond.set(collection.features as Feature<Geometry>[]);
    });

    afterNextRender(() => {
      const R = this.fenetre?.ResizeObserver;
      if (!R) return;
      const observateur = new R(([entree]) => this.taille.set(Math.max(240, Math.min(560, Math.floor(entree.contentRect.width)))));
      observateur.observe(this.hote.nativeElement);
      this.destruction.onDestroy(() => observateur.disconnect());
    });

    // Au début : centrer sur les universités. Puis, à chaque pays choisi : tourner et zoomer vers lui.
    effect(() => {
      const placees = this.placees();
      const code = this.pays();
      const enAvant = this.paysMisEnAvant();
      untracked(() => {
        const points = placees.filter((u) => !code || u.pays === code).map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
        if (points.length === 0) return;
        if (!code) {
          this.rotation.set([-centre(points)[0], -centre(points)[1]]);
          return;
        }
        const cadre = enAvant ? cadrePays(enAvant) : { centre: centre(points), etendue: etendue(points) };
        this.allerVers(cadre.centre, Math.min(ZOOM_MAX, Math.max(2, 1.3 / Math.max(cadre.etendue, 0.01))));
      });
    });

    effect(() => {
      const id = this.ouverte();
      if (id && this.placees().length > 0) untracked(() => this.montrer(id));
    });
  }

  /** Tourne vers l'université ouverte quand elle est derrière le globe, ou trop près du bord pour être cliquée. */
  private montrer(id: string): void {
    const c = this.placees().find((u) => u.id === id)?.coordonnees;
    if (!c) return;
    const [x, y] = this.projection()([c.lng, c.lat]) ?? [-1, -1];
    const rayon = this.taille() / 2;
    if (estVisible(this.rotation(), c.lng, c.lat) && Math.hypot(x - rayon, y - rayon) < rayon * 0.8) return;
    this.allerVers([c.lng, c.lat], this.zoom());
  }

  /** Clic ou Entrée sur un marqueur : ouvre la fiche, ou zoome pour séparer un groupe. */
  protected activer(g: Groupe): void {
    if (g.ids.length === 1) {
      this.choix.emit(g.ids[0]);
      return;
    }
    const points = this.placees()
      .filter((u) => g.ids.includes(u.id))
      .map((u) => [u.coordonnees!.lng, u.coordonnees!.lat] as Point);
    const rayonPx = this.taille() / 2;
    const voulu = (2.5 * RAYON_GROUPE) / (rayonPx * Math.max(etendue(points), 1e-4));
    this.allerVers(centre(points), Math.min(ZOOM_MAX, Math.max(this.zoom() * 2, voulu)));
  }

  protected zoomer(facteur: number): void {
    this.arreterAnimation();
    this.zoom.set(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.zoom() * facteur)));
  }

  protected tourner(dLng: number, dLat: number): void {
    this.arreterAnimation();
    const [l, p] = this.rotation();
    this.rotation.set([l + dLng / this.zoom(), Math.max(-90, Math.min(90, p + dLat / this.zoom()))]);
  }

  protected clavier(e: KeyboardEvent): void {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => this.tourner(10, 0),
      ArrowRight: () => this.tourner(-10, 0),
      ArrowUp: () => this.tourner(0, -10),
      ArrowDown: () => this.tourner(0, 10),
      '+': () => this.zoomer(1.5),
      '=': () => this.zoomer(1.5),
      '-': () => this.zoomer(1 / 1.5),
    };
    const action = actions[e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  }

  protected molette(e: WheelEvent): void {
    e.preventDefault();
    this.zoomer(Math.exp(-e.deltaY * 0.0015));
  }

  protected appui(e: PointerEvent): void {
    this.arreterAnimation();
    this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY, depart: { x: e.clientX, y: e.clientY } });
  }

  protected deplacement(e: PointerEvent): void {
    const avant = this.pointeurs.get(e.pointerId);
    if (!avant) return;
    const svg = e.currentTarget as SVGSVGElement;
    // La capture ne commence qu'au premier vrai déplacement : un simple clic reste un clic sur le marqueur.
    if (!this.capture && Math.hypot(e.clientX - avant.depart.x, e.clientY - avant.depart.y) > 4) {
      this.capture = true;
      svg.setPointerCapture?.(e.pointerId);
    }
    if (!this.capture) return;
    if (this.pointeurs.size === 2) {
      const [a, b] = [...this.pointeurs.entries()];
      const autre = a[0] === e.pointerId ? b[1] : a[1];
      const ecartAvant = Math.hypot(avant.x - autre.x, avant.y - autre.y);
      const ecartApres = Math.hypot(e.clientX - autre.x, e.clientY - autre.y);
      if (ecartAvant > 0) this.zoomer(ecartApres / ecartAvant);
    } else {
      const degParPx = 180 / (Math.PI * (this.taille() / 2) * this.zoom());
      const [l, p] = this.rotation();
      this.rotation.set([l + (e.clientX - avant.x) * degParPx, Math.max(-90, Math.min(90, p - (e.clientY - avant.y) * degParPx))]);
    }
    this.pointeurs.set(e.pointerId, { ...avant, x: e.clientX, y: e.clientY });
  }

  protected relache(e: PointerEvent): void {
    this.pointeurs.delete(e.pointerId);
    if (this.pointeurs.size === 0) this.capture = false;
  }

  /** Tourne et zoome vers `cible` ([lng, lat]) ; sans animation si l'utilisateur préfère moins de mouvement. */
  private allerVers(cible: Point, zoomCible: number): void {
    this.arreterAnimation();
    const depart: Point = [-this.rotation()[0], -this.rotation()[1]];
    const zoomDepart = this.zoom();
    const reduit = this.fenetre?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (reduit || !this.fenetre?.requestAnimationFrame) {
      this.rotation.set([-cible[0], -cible[1]]);
      this.zoom.set(zoomCible);
      return;
    }
    const interpoler = geoInterpolate(depart, cible);
    const debut = this.fenetre.performance.now();
    const pas = (maintenant: number) => {
      const t = Math.min(1, (maintenant - debut) / DUREE_ANIMATION);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const [lng, lat] = interpoler(e);
      this.rotation.set([-lng, -lat]);
      this.zoom.set(zoomDepart * (zoomCible / zoomDepart) ** e);
      if (t < 1) this.animation = this.fenetre!.requestAnimationFrame(pas);
    };
    this.animation = this.fenetre.requestAnimationFrame(pas);
  }

  private arreterAnimation(): void {
    if (this.animation) this.fenetre?.cancelAnimationFrame(this.animation);
    this.animation = 0;
  }
}
