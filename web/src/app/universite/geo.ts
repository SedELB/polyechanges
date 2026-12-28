import { geoBounds, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';

/** Un point de la sphère, en vecteur de longueur 1. */
export type Vecteur = [number, number, number];

/** Un repère du globe : les universités d'un même endroit, ou de plusieurs endroits proches. */
export interface Groupe {
  ids: string[];
  /** Le centre des universités du groupe, sur la sphère. */
  v: Vecteur;
  /** Combien d'endroits différents : à un seul, aucun zoom ne sépare ses universités. */
  lieux: number;
}

const RAD = Math.PI / 180;

export function versVecteur(lng: number, lat: number): Vecteur {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD)];
}

export const versLngLat = ([x, y, z]: Vecteur): [number, number] => [Math.atan2(y, x) / RAD, Math.asin(Math.max(-1, Math.min(1, z))) / RAD];

export const produit = (a: Vecteur, b: Vecteur): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Distance angulaire (radians), juste aussi pour deux points très proches. */
const ecart = (a: Vecteur, b: Vecteur): number => 2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));

/** Les universités rangées par endroit : celles d'une même ville ont les mêmes coordonnées. */
export function lieuxDe(universites: readonly { id: string; lng: number; lat: number }[]): Groupe[] {
  const lieux = new Map<string, Groupe>();
  for (const { id, lng, lat } of universites) {
    const cle = `${lng},${lat}`;
    const lieu = lieux.get(cle) ?? { ids: [], v: versVecteur(lng, lat), lieux: 1 };
    lieu.ids.push(id);
    lieux.set(cle, lieu);
  }
  return [...lieux.values()];
}

/**
 * Réunit les endroits à moins de `seuil` radians du centre d'un groupe déjà formé (dans l'ordre reçu) ; deux groupes
 * dont les centres se sont trop rapprochés n'en font qu'un. Mesuré sur la sphère et non à l'écran : tourner le globe ne
 * change jamais les groupes, seul le zoom les sépare.
 */
export function regrouper(lieux: readonly Groupe[], seuil: number): Groupe[] {
  const groupes: (Groupe & { somme: Vecteur })[] = [];
  const reunir = (g: Groupe & { somme: Vecteur }, autre: Groupe & { somme?: Vecteur }) => {
    const n = autre.ids.length;
    const s = autre.somme ?? (autre.v.map((c) => c * n) as Vecteur);
    g.ids = [...g.ids, ...autre.ids];
    g.lieux += autre.lieux;
    g.somme = g.somme.map((c, i) => c + s[i]) as Vecteur;
    const longueur = Math.hypot(...g.somme) || 1;
    g.v = g.somme.map((c) => c / longueur) as Vecteur;
  };
  for (const l of lieux) {
    const g = groupes.find((x) => ecart(x.v, l.v) < seuil);
    if (g) reunir(g, l);
    else groupes.push({ ...l, somme: l.v.map((c) => c * l.ids.length) as Vecteur });
  }
  for (let i = 0; i < groupes.length; i++) {
    const g = groupes[i];
    const j = groupes.findIndex((x, k) => k > i && ecart(x.v, g.v) < seuil);
    if (j < 0) continue;
    reunir(g, groupes.splice(j, 1)[0]);
    i = -1; // le centre a bougé : tout revérifier
  }
  return groupes.map(({ ids, v, lieux: n }) => ({ ids, v, lieux: n }));
}

export interface Rectangle {
  x: number;
  y: number;
  l: number;
  h: number;
}

/** Un bloc de noms à poser à côté de son point. */
export interface Demande extends Rectangle {
  cle: string;
}

const seTouchent = (a: Rectangle, b: Rectangle): boolean => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;

/** À droite, à gauche, en dessous ou au-dessus de son point : la première place libre, sinon pas de nom. Son propre repère (`cle`) ne gêne pas. */
export function placerNoms(demandes: readonly Demande[], pris: readonly (Rectangle & { cle?: string })[], marge: number): Map<string, Rectangle> {
  const occupes: (Rectangle & { cle?: string })[] = [...pris];
  const places = new Map<string, Rectangle>();
  for (const { cle, x, y, l, h } of demandes) {
    const essais: [number, number][] = [
      [x + marge, y - h / 2],
      [x - marge - l, y - h / 2],
      [x - l / 2, y + marge],
      [x - l / 2, y - marge - h],
    ];
    const place = essais.map(([px, py]) => ({ x: px, y: py, l, h })).find((r) => !occupes.some((o) => o.cle !== cle && seTouchent(r, o)));
    if (!place) continue;
    occupes.push(place);
    places.set(cle, place);
  }
  return places;
}

/** Plus grande distance angulaire (radians) entre deux points [lng, lat]. */
export function etendue(points: readonly [number, number][]): number {
  let max = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) max = Math.max(max, geoDistance(points[i], points[j]));
  return max;
}

interface Lieu {
  lat: number;
  lng: number;
}

/** Le rayon moyen de la Terre. */
const RAYON_KM = 6371;
const KM = new Intl.NumberFormat('fr-CA');

/** Distance à vol d'oiseau entre deux lieux, en kilomètres. */
export const distanceKm = (a: Lieu, b: Lieu): number => geoDistance([a.lng, a.lat], [b.lng, b.lat]) * RAYON_KM;

/** « 340 km », « 1 200 km » : la position d'une université n'est pas assez précise pour en dire plus. */
export function enKm(km: number): string {
  if (km < 10) return 'moins de 10\u00a0km';
  const pas = km < 1000 ? 10 : 100;
  return `${KM.format(Math.round(km / pas) * pas)}\u00a0km`;
}

/** Centre moyen de points [lng, lat] (moyenne simple : suffisante pour des points d'un même pays). */
export function centre(points: readonly [number, number][]): [number, number] {
  const n = points.length || 1;
  return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
}

/** Le pays (contour du fond de carte) qui contient l'un des points, ou `null`. */
export function paysContenant(pays: readonly Feature<Geometry>[], points: readonly [number, number][]): Feature<Geometry> | null {
  for (const p of points) {
    const f = pays.find((x) => geoContains(x, p));
    if (f) return f;
  }
  return null;
}

/** Centre et étendue angulaire (radians) d'un pays, pour le cadrer. */
export function cadrePays(pays: Feature<Geometry>): { centre: [number, number]; etendue: number } {
  const [[o, s], [e, n]] = geoBounds(pays);
  return { centre: geoCentroid(pays) as [number, number], etendue: geoDistance([o, s], [e, n]) };
}

/** Un nom qui sortirait d'un cadre de largeur `largeur` revient dedans, au-dessus de son repère (à la hauteur `y`) pour ne pas le cacher. */
export function dansLeCadre(r: Rectangle, y: number, largeur: number): Rectangle {
  const x = Math.max(4, Math.min(r.x, largeur - r.l - 4));
  return x === r.x ? r : { ...r, x, y: y - 12 - r.h };
}
