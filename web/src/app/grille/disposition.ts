import type { CoursGrille, Grille, PositionGrille, SectionVide, Trimestre } from '@shared/mvp';
import { estHorsGrille, texteExigence } from './regles';

/** Géométrie du graphe, en px (les cartes ont une taille fixe pour que les flèches tombent juste). */
export const CARTE = { largeur: 168, hauteur: 100 } as const;
const ECART_X = 64;
const ECART_Y = 20;
const MARGE = 8;
/** Hauteur des deux lignes d'en-tête (année, puis trimestre). */
export const ENTETE = 60;
/** Écart des arcs entre deux cours d'une même colonne (corequis d'un même trimestre). */
const BOUCLE = 30;

const ORDRE_TRIMESTRE: Record<Trimestre, number> = { automne: 0, hiver: 1, ete: 2 };
export const NOM_TRIMESTRE: Record<Trimestre, string> = { automne: 'Automne', hiver: 'Hiver', ete: 'Été' };

export interface Colonne {
  annee: number;
  trimestre: Trimestre;
  /** Intitulé du PDF s'il y en a un, sinon le nom du trimestre. */
  titre: string;
  x: number;
}

export interface Annee {
  annee: number;
  x: number;
  largeur: number;
}

export type Noeud =
  | { genre: 'cours'; cours: CoursGrille; x: number; y: number; texteHorsGraphe: string | null }
  | { genre: 'section'; section: SectionVide; x: number; y: number };

export interface Arete {
  de: string;
  vers: string;
  type: 'pre' | 'co';
  /** Chemin SVG (courbe de Bézier) du bord de `de` au bord de `vers`. */
  chemin: string;
}

export interface Disposition {
  largeur: number;
  hauteur: number;
  annees: Annee[];
  colonnes: Colonne[];
  noeuds: Noeud[];
  aretes: Arete[];
  /** Sections vides que le PDF ne place dans aucun trimestre (affichées sous le graphe). */
  sectionsSansPlace: SectionVide[];
}

const cleColonne = (p: PositionGrille) => `${p.annee}-${p.trimestre}`;

/**
 * Ce que les flèches ne peuvent pas montrer, en texte : préalables en crédits et exigences dont aucun sigle n'est
 * dans la grille (ex. « PRE : 55 crédits · CO : MTH9999 »). `null` s'il n'y a rien.
 */
export function texteHorsGraphe(cours: CoursGrille, grille: Grille): string | null {
  const pre = cours.prealables.filter((e) => e.type === 'credits' || estHorsGrille(e, grille)).map(texteExigence);
  const co = cours.corequis.filter((e) => e.type === 'credits' || estHorsGrille(e, grille)).map(texteExigence);
  const parties = [pre.length ? `PRE : ${pre.join(' ; ')}` : '', co.length ? `CO : ${co.join(' ; ')}` : ''].filter(Boolean);
  return parties.length ? parties.join(' · ') : null;
}

/** Place chaque cours dans la colonne de son trimestre (ordre de la grille) et trace les flèches PRE et CO. */
export function disposer(grille: Grille): Disposition {
  const positions = [...grille.cours.map((c) => c.position), ...grille.sectionsVides.flatMap((s) => (s.position ? [s.position] : []))];
  const parCle = new Map<string, PositionGrille>();
  for (const p of positions) if (!parCle.has(cleColonne(p))) parCle.set(cleColonne(p), p);
  // L'intitulé du PDF d'une colonne : le premier qui en donne un.
  const libelles = new Map<string, string>();
  for (const p of positions) if (p.libelle && !libelles.has(cleColonne(p))) libelles.set(cleColonne(p), p.libelle);

  const triees = [...parCle.values()].sort((a, b) => a.annee - b.annee || ORDRE_TRIMESTRE[a.trimestre] - ORDRE_TRIMESTRE[b.trimestre]);
  const pas = CARTE.largeur + ECART_X;
  const colonnes: Colonne[] = triees.map((p, i) => ({
    annee: p.annee,
    trimestre: p.trimestre,
    titre: libelles.get(cleColonne(p)) ?? NOM_TRIMESTRE[p.trimestre],
    x: MARGE + i * pas,
  }));
  const indice = new Map(triees.map((p, i) => [cleColonne(p), i]));

  const lignes = colonnes.map(() => 0);
  const placer = (p: PositionGrille) => {
    const i = indice.get(cleColonne(p)) ?? 0;
    const y = ENTETE + lignes[i] * (CARTE.hauteur + ECART_Y);
    lignes[i]++;
    return { x: colonnes[i].x, y, colonne: i, ligne: lignes[i] - 1 };
  };

  const noeuds: Noeud[] = [];
  const ou = new Map<string, Place>();
  for (const cours of grille.cours) {
    const p = placer(cours.position);
    ou.set(cours.sigle, p);
    noeuds.push({ genre: 'cours', cours, x: p.x, y: p.y, texteHorsGraphe: texteHorsGraphe(cours, grille) });
  }
  for (const section of grille.sectionsVides) {
    if (!section.position) continue;
    const p = placer(section.position);
    noeuds.push({ genre: 'section', section, x: p.x, y: p.y });
  }

  const aretes: Arete[] = [];
  const vues = new Set<string>();
  for (const cours of grille.cours) {
    const vers = ou.get(cours.sigle);
    if (!vers) continue;
    for (const [type, exigences] of [
      ['pre', cours.prealables],
      ['co', cours.corequis],
    ] as const) {
      for (const e of exigences) {
        if (e.type !== 'cours') continue;
        for (const sigle of e.sigles) {
          const de = ou.get(sigle);
          const cle = `${sigle}>${cours.sigle}>${type}`;
          if (!de || sigle === cours.sigle || vues.has(cle)) continue;
          vues.add(cle);
          aretes.push({ de: sigle, vers: cours.sigle, type, chemin: courbe(de, vers) });
        }
      }
    }
  }

  const annees: Annee[] = [];
  for (const c of colonnes) {
    const derniere = annees.at(-1);
    if (derniere?.annee === c.annee) derniere.largeur = c.x + CARTE.largeur - derniere.x;
    else annees.push({ annee: c.annee, x: c.x, largeur: CARTE.largeur });
  }

  const lignesMax = Math.max(0, ...lignes);
  return {
    largeur: colonnes.length ? MARGE * 2 + colonnes.length * pas - ECART_X + BOUCLE : 0,
    hauteur: ENTETE + lignesMax * (CARTE.hauteur + ECART_Y),
    annees,
    colonnes,
    noeuds,
    aretes,
    sectionsSansPlace: grille.sectionsVides.filter((s) => !s.position),
  };
}

/** Place d'une carte : coordonnées, colonne et rang dans la colonne. */
interface Place {
  x: number;
  y: number;
  colonne: number;
  ligne: number;
}

/**
 * Courbe du bord de la carte `a` au bord de la carte `b`. Vers la colonne suivante : une courbe directe. Plus loin :
 * la flèche passe dans l'espace entre deux rangées, pour ne pas glisser sous les cartes des trimestres sautés. Dans
 * la même colonne : un arc à droite. Vers l'arrière : une courbe directe.
 */
function courbe(a: Place, b: Place): string {
  const ya = a.y + CARTE.hauteur / 2;
  const yb = b.y + CARTE.hauteur / 2;
  const n = (v: number) => Math.round(v * 10) / 10;
  if (b.colonne === a.colonne + 1) {
    const x1 = a.x + CARTE.largeur;
    const x2 = b.x;
    const d = (x2 - x1) / 2;
    return `M${n(x1)},${n(ya)} C${n(x1 + d)},${n(ya)} ${n(x2 - d)},${n(yb)} ${n(x2)},${n(yb)}`;
  }
  if (b.colonne > a.colonne) {
    const x1 = a.x + CARTE.largeur;
    const x2 = b.x;
    const h = ECART_X / 2;
    // L'espace entre rangées du côté de la carte d'arrivée (au-dessus de la première rangée : sous l'en-tête).
    const ligne = b.ligne > a.ligne ? a.ligne + 1 : a.ligne;
    const yg = ENTETE + ligne * (CARTE.hauteur + ECART_Y) - ECART_Y / 2;
    return (
      `M${n(x1)},${n(ya)} C${n(x1 + h)},${n(ya)} ${n(x1)},${n(yg)} ${n(x1 + h)},${n(yg)} ` +
      `L${n(x2 - h)},${n(yg)} C${n(x2)},${n(yg)} ${n(x2 - h)},${n(yb)} ${n(x2)},${n(yb)}`
    );
  }
  if (a.colonne === b.colonne) {
    const x = a.x + CARTE.largeur;
    return `M${n(x)},${n(ya)} C${n(x + BOUCLE)},${n(ya)} ${n(x + BOUCLE)},${n(yb)} ${n(x)},${n(yb)}`;
  }
  const x1 = a.x;
  const x2 = b.x + CARTE.largeur;
  const d = (x1 - x2) / 2;
  return `M${n(x1)},${n(ya)} C${n(x1 - d)},${n(ya)} ${n(x2 + d)},${n(yb)} ${n(x2)},${n(yb)}`;
}
