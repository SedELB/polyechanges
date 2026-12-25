import { arretCours, arretUniversite, BILAN, DOSSIER, GRILLE, PROFIL } from './plan';

export type Point = readonly [x: number, y: number];

/** Le plan du trajet, en unités du dessin : un étage par choix, que le train descend en serpentant. */
export interface Geometrie {
  arrets: readonly Point[];
  /** Le tracé de chaque voie, par ses deux arrêts (« 1-2 »). */
  voies: Readonly<Record<string, string>>;
  /** Les étages, et où s'écrit leur nom. */
  etages: readonly { nom: string; y: number; x: number; base: number; ancre: 'start' | 'end' }[];
  /** Les bandes des étages. */
  bande: { x: number; largeur: number; hauteur: number };
  /** Le milieu du plan et sa taille. */
  centre: Point;
  taille: Point;
  /** Tailles du texte : nom d'un arrêt, ce qui y est fait, nom d'un étage ; `max` est ce qui tient sous un arrêt, en lettres. */
  texte: { nom: number; detail: number; etage: number; lignes: readonly [number, number]; max: number };
}

const ETAGES = ['Préparer', '1er choix', '2e choix', '3e choix', 'Déposer'];
/** Hauteur de chaque étage. */
const Y = [150, 470, 790, 1110, 1430];
const HAUT = 130;
const BANDE = 292;

/** Les x de chaque étage : le train repart toujours du côté où il est arrivé. */
interface Largeurs {
  x: readonly (readonly [number, number])[];
  droite: number;
  gauche: number;
  /** Le détour des choix laissés vides, à l'extérieur du virage de gauche. */
  dehors: number;
  rayon: number;
}

function tracer({ x, droite, gauche, dehors, rayon: r }: Largeurs): Pick<Geometrie, 'arrets' | 'voies'> {
  const arrets = x.flatMap(([a, b], i): Point[] => [
    [a, Y[i]],
    [b, Y[i]],
  ]);
  const voies: Record<string, string> = {};
  const droit = (i: number, j: number): void => {
    voies[`${i}-${j}`] = `M${arrets[i].join(' ')}H${arrets[j][0]}`;
  };
  /** Un virage : sort de l'étage par le côté `X`, descend, et rentre dans le suivant. */
  const virage = (i: number, j: number, X: number): void => {
    const [[a, y], [c, z]] = [arrets[i], arrets[j]];
    const k = X > a ? r : -r;
    voies[`${i}-${j}`] = `M${a} ${y}H${X - k}Q${X} ${y} ${X} ${y + r}V${z - r}Q${X} ${z} ${X - k} ${z}H${c}`;
  };
  droit(PROFIL, GRILLE);
  virage(GRILLE, arretUniversite(0), droite);
  for (const n of [0, 1, 2]) droit(arretUniversite(n), arretCours(n));
  virage(arretCours(0), arretUniversite(1), gauche);
  virage(arretCours(1), arretUniversite(2), droite);
  virage(arretCours(2), BILAN, gauche);
  droit(BILAN, DOSSIER);
  // Un seul choix : tout droit par la gauche. Deux : par la droite, puis entre les deux derniers étages.
  virage(arretCours(0), BILAN, dehors);
  const [[a, y], [c, z]] = [arrets[arretCours(1)], arrets[BILAN]];
  const entre = (Y[3] + BANDE + Y[4]) / 2 - HAUT;
  voies[`${arretCours(1)}-${BILAN}`] =
    `M${a} ${y}H${droite - r}Q${droite} ${y} ${droite} ${y + r}V${entre - r}Q${droite} ${entre} ${droite - r} ${entre}` +
    `H${dehors + r}Q${dehors} ${entre} ${dehors} ${entre + (z - entre) / 2}Q${dehors} ${z} ${dehors + r} ${z}H${c}`;
  return { arrets, voies };
}

/** Sur un ordinateur : les noms des étages s'écrivent à côté des arrêts. */
export const LARGE: Geometrie = {
  ...tracer({ x: [[330, 1000], [1190, 640], [560, 1110], [1190, 640], [560, 1180]], droite: 1560, gauche: 230, dehors: 140, rayon: 70 }),
  etages: ETAGES.map((nom, i) => ({ nom, y: Y[i] - HAUT, x: i === 0 ? 1480 : i % 2 ? 1720 : 80, base: Y[i] + 122, ancre: i === 0 || i % 2 ? 'end' : 'start' })),
  bande: { x: 40, largeur: 1720, hauteur: BANDE },
  centre: [900, 790],
  taille: [1840, 1660],
  texte: { nom: 34, detail: 29, etage: 58, lignes: [67, 104], max: 31 },
};

/** Sur un téléphone, ou une tablette debout : un plan presque deux fois plus étroit, des lettres plus grandes, et le nom de l'étage au-dessus. */
export const ETROITE: Geometrie = {
  ...tracer({ x: [[250, 740], [740, 250], [250, 740], [740, 250], [250, 740]], droite: 930, gauche: 90, dehors: 45, rayon: 50 }),
  etages: ETAGES.map((nom, i) => ({ nom, y: Y[i] - HAUT, x: i % 2 || i === 0 ? 60 : 940, base: Y[i] - 66, ancre: i % 2 || i === 0 ? 'start' : 'end' })),
  bande: { x: 15, largeur: 970, hauteur: BANDE },
  centre: [500, 790],
  taille: [1000, 1660],
  texte: { nom: 40, detail: 33, etage: 46, lignes: [70, 110], max: 25 },
};

const borner = (x: number, min: number, max: number): number => Math.max(min, Math.min(max, x));

/** L'échelle pendant le voyage : on voit d'où l'on vient et où l'on va, et le nom des arrêts reste lisible. */
export const echelleVoyage = (g: Geometrie, largeur: number): number => (g === ETROITE ? borner(largeur / 750, 0.42, 0.7) : borner(largeur / 1750, 0.6, 0.86));

/** Où regarder pour suivre le point (x, y) dans un cadre de `l` sur `h` : au plus un quart du cadre reste vide de chaque côté. */
export function viser(g: Geometrie, [x, y]: Point, k: number, l: number, h: number): Point {
  const vers = (v: number, milieu: number, taille: number, cadre: number): number => {
    const marge = taille / 2 - cadre / k / 4;
    return marge > 0 ? borner(v, milieu - marge, milieu + marge) : milieu;
  };
  return [vers(x, g.centre[0], g.taille[0], l), vers(y, g.centre[1], g.taille[1], h)];
}

/** L'échelle qui montre tout le plan ; s'il n'entre pas en hauteur, il garde une taille lisible et se fait défiler. */
export const echelleEntiere = (g: Geometrie, largeur: number, hauteur: number): number => Math.min(largeur / g.taille[0], Math.max(hauteur / g.taille[1], g === ETROITE ? 0.4 : 0.45));
