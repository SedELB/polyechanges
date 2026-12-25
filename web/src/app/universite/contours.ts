import type { Feature, Geometry, Position } from 'geojson';
import { produit, type Vecteur, versVecteur } from './geo';

/** Un contour fermé, en points de la sphère, avec le cercle qui le contient pour savoir s'il est à l'écran. */
export interface Contour {
  points: Float32Array;
  centre: Vecteur;
  /** Rayon de ce cercle, en radians. */
  rayon: number;
}

export interface Trait {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
}

export interface Vue {
  face: Vecteur;
  /** Le point du globe face à l'écran, en radians. */
  lng: number;
  lat: number;
  /** Rayon de la sphère, en px. */
  rayon: number;
  /** Angle au-delà duquel un point est hors de l'écran. */
  angle: number;
  x: number;
  y: number;
}

/** Deux points plus proches que ceci à l'écran (px) n'en font qu'un. */
const PAS = 0.6;

const angleEntre = (a: Vecteur, b: Vecteur): number => Math.acos(Math.max(-1, Math.min(1, produit(a, b))));

function contour(anneau: readonly Position[]): Contour {
  const points = new Float32Array(anneau.length * 3);
  const somme: Vecteur = [0, 0, 0];
  const vecteurs = anneau.map(([lng, lat]) => versVecteur(lng, lat));
  vecteurs.forEach((v, i) => {
    points.set(v, i * 3);
    for (let k = 0; k < 3; k++) somme[k] += v[k];
  });
  const longueur = Math.hypot(...somme) || 1;
  const centre = somme.map((c) => c / longueur) as Vecteur;
  return { points, centre, rayon: Math.max(...vecteurs.map((v) => angleEntre(centre, v))) };
}

/** Tous les contours d'un pays : une île par contour, pour ne dessiner que celles à l'écran. */
export function contoursDe({ geometry: g }: Feature<Geometry>): Contour[] {
  if (g.type === 'Polygon') return g.coordinates.map(contour);
  return g.type === 'MultiPolygon' ? g.coordinates.flat().map(contour) : [];
}

/**
 * Trace un contour sans passer par d3 : un simple calcul par point. Un point derrière le globe est ramené sur son bord ;
 * c'est juste tant que ce bord est hors de l'écran, donc à réserver au globe vu de près.
 */
export function tracer(trait: Trait, c: Contour, vue: Vue): void {
  if (angleEntre(c.centre, vue.face) > c.rayon + vue.angle) return;
  const [sl, cl, sp, cp] = [Math.sin(vue.lng), Math.cos(vue.lng), Math.sin(vue.lat), Math.cos(vue.lat)];
  const { points } = c;
  let px = 0;
  let py = 0;
  for (let i = 0; i < points.length; i += 3) {
    const [a, b, z] = [points[i], points[i + 1], points[i + 2]];
    let x = cl * b - sl * a;
    let y = cp * z - sp * (cl * a + sl * b);
    if (cp * (cl * a + sl * b) + sp * z < 0) {
      const n = Math.hypot(x, y) || 1;
      x /= n;
      y /= n;
    }
    x = vue.x + vue.rayon * x;
    y = vue.y - vue.rayon * y;
    if (i === 0) trait.moveTo(x, y);
    else if (Math.abs(x - px) + Math.abs(y - py) < PAS) continue;
    else trait.lineTo(x, y);
    px = x;
    py = y;
  }
  trait.closePath();
}
