import { geoDistance, geoInterpolate, geoOrthographic } from 'd3-geo';
import { produit, type Vecteur, versLngLat, versVecteur } from './geo';

type Point = [number, number];

/** Polytechnique Montréal : le départ de toutes les lignes. */
export const DEPART: Point = [-73.6132, 45.5048];
const PAS = 72;

/** Un point de la ligne : sa place au sol, et sa hauteur au-dessus de la sphère (1 = au sol). */
export interface Etape {
  lngLat: Point;
  v: Vecteur;
  hauteur: number;
}

/** La ligne de Montréal à une université : le plus court chemin, qui passe d'autant plus haut que l'université est loin. */
export function ligneVers(cible: Point): Etape[] {
  const distance = geoDistance(DEPART, cible);
  const trajet = geoInterpolate(DEPART, cible);
  return Array.from({ length: PAS + 1 }, (_, i) => {
    const lngLat = trajet(i / PAS);
    return { lngLat, v: versVecteur(...lngLat), hauteur: 1 + 0.12 * distance * Math.sin((Math.PI * i) / PAS) };
  });
}

/** D'où regarder la ligne : ses deux bouts sont devant, et un pas de côté montre sa courbe au lieu d'un trait droit. */
export function vueDe(cible: Point): Point {
  const [a, b] = [versVecteur(...DEPART), versVecteur(...cible)];
  const m = versVecteur(...geoInterpolate(DEPART, cible)(0.5));
  const cote: Vecteur = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Vers le sud, pour garder les villes d'arrivée loin du bord.
  const longueur = Math.hypot(...cote) * (cote[2] > 0 ? -1 : 1) || 1;
  const angle = 0.6 * (1 - geoDistance(DEPART, cible) / Math.PI);
  const [lng, lat] = versLngLat(m.map((x, i) => x * Math.cos(angle) + (cote[i] / longueur) * Math.sin(angle)) as Vecteur);
  return [lng, Math.max(-85, Math.min(85, lat))];
}

/** Les bouts de ligne du bon côté du globe (`devant`) ou de l'autre, jusqu'à la fraction `part` du trajet. */
export function troncons(etapes: readonly Etape[], face: Vecteur, part: number, devant: boolean): Etape[][] {
  const vues = etapes.slice(0, Math.ceil(part * (etapes.length - 1)) + 1);
  const bouts: Etape[][] = [[]];
  for (const e of vues) {
    if (produit(e.v, face) >= 0 === devant) bouts.at(-1)!.push(e);
    else if (bouts.at(-1)!.length > 0) bouts.push([]);
  }
  return bouts.filter((b) => b.length > 1);
}

/** Le zoom où toute la ligne, sommet compris, tient dans un cadre de `demiL` par `demiH` autour du globe de rayon `rayon`. */
export function zoomLigne(etapes: readonly Etape[], face: Point, rayon: number, demiL: number, demiH: number): number {
  const projection = geoOrthographic().scale(1).translate([0, 0]).rotate([-face[0], -face[1]]);
  const bouts = etapes.map((e) => (projection(e.lngLat) ?? [0, 0]).map((v) => Math.abs(v) * e.hauteur));
  const [x, y] = [0, 1].map((i) => Math.max(1, ...bouts.map((b) => b[i])));
  return Math.max(0.5, Math.min(1, demiL / (rayon * x), demiH / (rayon * y)));
}

/**
 * Ce qu'il reste de la hauteur d'une ligne pour qu'aucun de ses points ne sorte du cadre : 1 si elle y tient, 0 si elle doit
 * rester au sol. `points` : l'écart au centre du globe, au sol, et la hauteur voulue.
 */
export function resserrer(points: readonly { dx: number; dy: number; hauteur: number }[], demiL: number, demiH: number): number {
  return points.reduce((reste, { dx, dy, hauteur }) => {
    if (hauteur <= 1) return reste;
    const possible = Math.min(demiL / Math.max(1e-6, Math.abs(dx)), demiH / Math.max(1e-6, Math.abs(dy)));
    return Math.min(reste, Math.max(0, (possible - 1) / (hauteur - 1)));
  }, 1);
}
