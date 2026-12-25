import { arretCours, arretDossier, arretUniversite, BILAN, GRILLE, PROFIL } from './plan';

export type Point = readonly [x: number, y: number];

/** Le plan du trajet, en unités du dessin : un étage par choix, que le train descend en serpentant. */
export interface Geometrie {
  arrets: readonly Point[];
  /** Le tracé de chaque voie, par ses deux arrêts (« 1-2 »). */
  voies: Readonly<Record<string, string>>;
  /** Les étages, et où s'écrit leur nom. */
  etages: readonly { nom: string; y: number; hauteur: number; x: number; base: number; ancre: 'start' | 'end' }[];
  /** Les bandes des étages. */
  bande: { x: number; largeur: number };
  /** Le milieu du plan et sa taille. */
  centre: Point;
  taille: Point;
  /** Tailles du texte : nom d'un arrêt, ce qui y est fait, nom d'un étage ; `max` est ce qui tient sous un arrêt, en lettres. */
  texte: { nom: number; detail: number; etage: number; lignes: readonly [number, number]; max: number };
  /** Au bout d'une branche, le texte s'écrit à droite de l'arrêt : à `x`, sur ces deux lignes. */
  cote: { x: number; lignes: readonly [number, number]; max: number };
}

const ETAGES = ['Préparer', '1er choix', '2e choix', '3e choix', 'Déposer'];
/** D'une branche à l'autre. */
const ECART = 120;
/** Les branches des dossiers partent en éventail : celle du milieu est tout droit après le bilan. */
const DOSSIERS = [1430, 1430 + ECART, 1430 + 2 * ECART];
/** Hauteur de la voie de chaque étage. */
const Y = [150, 470, 790, 1110, DOSSIERS[1]];
const HAUT = 130;
const BANDE = 292;
/** Le haut de chaque étage ; le dernier est plus grand, pour ses trois branches. */
const HAUTS = [...Y.slice(0, 4), DOSSIERS[0]].map((y) => y - HAUT);
const hauteurDe = (i: number): number => (i < 4 ? BANDE : BANDE - 70 + 2 * ECART);
const BAS = HAUTS[4] + hauteurDe(4);
/** Tout le plan, en hauteur : des bandes et une marge. */
const HAUTEUR = BAS + 68;
const MILIEU = HAUTEUR / 2 - 40;

/** Les x de chaque étage : le train repart toujours du côté où il est arrivé. */
interface Largeurs {
  x: readonly (readonly [number, number])[];
  droite: number;
  gauche: number;
  /** Le détour des choix laissés vides, à l'extérieur du virage de gauche. */
  dehors: number;
  rayon: number;
  /** Le dernier étage : le bilan, l'aiguillage d'où partent les branches, et leur bout. */
  bilan: number;
  aiguillage: number;
  dossiers: number;
}

/** Le rayon de l'aiguillage : ses deux courbes tiennent entre deux branches. */
const COURBE = 50;

function tracer({ x, droite, gauche, dehors, rayon: r, bilan, aiguillage, dossiers }: Largeurs): Pick<Geometrie, 'arrets' | 'voies'> {
  const arrets: Point[] = [
    ...x.flatMap(([a, b], i): Point[] => [
      [a, Y[i]],
      [b, Y[i]],
    ]),
    [bilan, Y[4]],
    ...DOSSIERS.map((y): Point => [dossiers, y]),
  ];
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
  // Du bilan, ou du bout d'une branche (le train repart en arrière), à une autre branche par l'aiguillage.
  const aiguiller = (i: number, j: number): void => {
    const [[a, y], [c, z]] = [arrets[i], arrets[j]];
    const [k, v] = [a < aiguillage ? -COURBE : COURBE, z > y ? COURBE : -COURBE];
    voies[`${i}-${j}`] = `M${a} ${y}H${aiguillage + k}Q${aiguillage} ${y} ${aiguillage} ${y + v}V${z - v}Q${aiguillage} ${z} ${aiguillage + COURBE} ${z}H${c}`;
  };
  aiguiller(BILAN, arretDossier(0));
  droit(BILAN, arretDossier(1));
  aiguiller(BILAN, arretDossier(2));
  aiguiller(arretDossier(0), arretDossier(1));
  aiguiller(arretDossier(0), arretDossier(2));
  aiguiller(arretDossier(1), arretDossier(2));
  // Un seul choix : tout droit par la gauche. Deux : par la droite, puis entre les deux derniers étages.
  virage(arretCours(0), BILAN, dehors);
  const [[a, y], [c, z]] = [arrets[arretCours(1)], arrets[BILAN]];
  const entre = (HAUTS[3] + BANDE + HAUTS[4]) / 2;
  voies[`${arretCours(1)}-${BILAN}`] =
    `M${a} ${y}H${droite - r}Q${droite} ${y} ${droite} ${y + r}V${entre - r}Q${droite} ${entre} ${droite - r} ${entre}` +
    `H${dehors + r}Q${dehors} ${entre} ${dehors} ${entre + (z - entre) / 2}Q${dehors} ${z} ${dehors + r} ${z}H${c}`;
  return { arrets, voies };
}

/** Sur un ordinateur : les noms des étages s'écrivent à côté des arrêts. */
export const LARGE: Geometrie = {
  ...tracer({ x: [[330, 1000], [1190, 640], [560, 1110], [1190, 640]], droite: 1560, gauche: 230, dehors: 140, rayon: 70, bilan: 560, aiguillage: 820, dossiers: 930 }),
  etages: ETAGES.map((nom, i) => ({ nom, y: HAUTS[i], hauteur: hauteurDe(i), x: i === 0 ? 1480 : i % 2 ? 1720 : 80, base: Y[i] + 122, ancre: i === 0 || i % 2 ? 'end' : 'start' })),
  bande: { x: 40, largeur: 1720 },
  centre: [900, MILIEU],
  taille: [1840, HAUTEUR],
  texte: { nom: 34, detail: 29, etage: 58, lignes: [67, 104], max: 31 },
  cote: { x: 44, lignes: [-4, 34], max: 52 },
};

/** Sur un téléphone, ou une tablette debout : un plan presque deux fois plus étroit, des lettres plus grandes, et le nom de l'étage au-dessus. */
export const ETROITE: Geometrie = {
  ...tracer({ x: [[250, 740], [740, 250], [250, 740], [740, 250]], droite: 930, gauche: 90, dehors: 45, rayon: 50, bilan: 225, aiguillage: 360, dossiers: 440 }),
  etages: ETAGES.map((nom, i) => ({ nom, y: HAUTS[i], hauteur: hauteurDe(i), x: i % 2 || i === 0 ? 60 : 940, base: HAUTS[i] + 64, ancre: i % 2 || i === 0 ? 'start' : 'end' })),
  bande: { x: 15, largeur: 970 },
  centre: [500, MILIEU],
  taille: [1000, HAUTEUR],
  texte: { nom: 40, detail: 33, etage: 46, lignes: [70, 110], max: 25 },
  cote: { x: 42, lignes: [-5, 36], max: 29 },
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
