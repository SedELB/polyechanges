import { geoBounds, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import type { Feature, Geometry } from 'geojson';

/** Un point projeté à l'écran. */
export interface PointEcran {
  id: string;
  x: number;
  y: number;
}

/** Un marqueur : une université, ou plusieurs universités proches regroupées. */
export interface Groupe {
  ids: string[];
  x: number;
  y: number;
}

/**
 * Regroupe les points à moins de `rayon` px du centre d'un groupe déjà formé (dans l'ordre reçu). Le centre d'un
 * groupe est la moyenne de ses points ; deux groupes dont les centres se sont trop rapprochés n'en font qu'un, pour
 * qu'aucun marqueur n'en cache un autre.
 */
export function regrouper(points: readonly PointEcran[], rayon: number): Groupe[] {
  const groupes: (Groupe & { sx: number; sy: number })[] = [];
  for (const p of points) {
    const g = groupes.find((x) => Math.hypot(x.x - p.x, x.y - p.y) < rayon);
    if (g) {
      g.ids.push(p.id);
      g.sx += p.x;
      g.sy += p.y;
      g.x = g.sx / g.ids.length;
      g.y = g.sy / g.ids.length;
    } else {
      groupes.push({ ids: [p.id], x: p.x, y: p.y, sx: p.x, sy: p.y });
    }
  }
  for (let i = 0; i < groupes.length; i++) {
    const g = groupes[i];
    const j = groupes.findIndex((x, k) => k > i && Math.hypot(x.x - g.x, x.y - g.y) < rayon);
    if (j < 0) continue;
    const [voisin] = groupes.splice(j, 1);
    g.ids.push(...voisin.ids);
    g.sx += voisin.sx;
    g.sy += voisin.sy;
    g.x = g.sx / g.ids.length;
    g.y = g.sy / g.ids.length;
    i = -1; // le centre a bougé : tout revérifier
  }
  return groupes.map(({ ids, x, y }) => ({ ids, x, y }));
}

/** Vrai si le point [lng, lat] est sur la face visible d'un globe orthographique tourné de `rotation`. */
export function estVisible(rotation: readonly [number, number], lng: number, lat: number): boolean {
  return geoDistance([lng, lat], [-rotation[0], -rotation[1]]) < Math.PI / 2 - 1e-6;
}

/** Plus grande distance angulaire (radians) entre deux points [lng, lat]. */
export function etendue(points: readonly [number, number][]): number {
  let max = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) max = Math.max(max, geoDistance(points[i], points[j]));
  return max;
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
