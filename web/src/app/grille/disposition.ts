import type { PositionGrille, SectionVide, Trimestre } from '@shared/mvp';
import { cleCase, type CoursAffiche, creditsPoses, type GrilleAffichee } from './auChoix';
import { estHorsGrille, texteExigence } from './regles';

/** Géométrie du plan, en px : la place d'un cours, dont la station occupe le coin supérieur gauche. */
export const CARTE = { largeur: 156, hauteur: 84 } as const;
/** Centre de la station dans la place du cours, et son rayon. */
export const STATION = { x: 14, y: 18, r: 14 } as const;
const ECART_X = 44;
const ECART_Y = 20;
const MARGE = 16;
/** Hauteur des titres de colonne (trimestre, puis année). */
export const ENTETE = 72;
/** Rayon des virages, et décalage entre deux lignes parallèles dans le même couloir. */
const VIRAGE = 8;
const VOIE = 6;

const ORDRE_TRIMESTRE: Record<Trimestre, number> = { automne: 0, hiver: 1, ete: 2 };
const NOM_TRIMESTRE: Record<Trimestre, string> = { automne: 'Automne', hiver: 'Hiver', ete: 'Été' };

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
  | { genre: 'cours'; cours: CoursAffiche; x: number; y: number; texteHorsGraphe: string | null }
  | ({ genre: 'section'; x: number; y: number } & SectionPlacee);

/** Une section vide, sa clé et les crédits déjà choisis pour elle. */
export interface SectionPlacee {
  section: SectionVide;
  cle: string;
  poses: number;
}

export interface Arete {
  de: string;
  vers: string;
  type: 'pre' | 'co';
  /** Chemin SVG de la station de `de` à celle de `vers` : segments droits et virages arrondis, sans croiser un texte. */
  chemin: string;
}

export interface Disposition {
  largeur: number;
  hauteur: number;
  annees: Annee[];
  colonnes: Colonne[];
  noeuds: Noeud[];
  aretes: Arete[];
}

const cleColonne = (p: PositionGrille) => `${p.annee}-${p.trimestre}`;

/**
 * Ce que les flèches ne peuvent pas montrer, en texte : préalables en crédits et exigences dont aucun sigle n'est
 * dans la grille (ex. « PRE : 55 crédits · CO : MTH9999 »). `null` s'il n'y a rien.
 */
export function texteHorsGraphe(cours: CoursAffiche, grille: GrilleAffichee): string | null {
  const pre = cours.prealables.filter((e) => e.type === 'credits' || estHorsGrille(e, grille)).map(texteExigence);
  const co = cours.corequis.filter((e) => e.type === 'credits' || estHorsGrille(e, grille)).map(texteExigence);
  const parties = [pre.length ? `PRE : ${pre.join(' ; ')}` : '', co.length ? `CO : ${co.join(' ; ')}` : ''].filter(Boolean);
  return parties.length ? parties.join(' · ') : null;
}

/** Les sections vides, avec ce qui est déjà choisi pour elles. */
export const sectionsPlacees = (grille: GrilleAffichee): SectionPlacee[] =>
  grille.sectionsVides.map((section) => {
    const cle = cleCase(section);
    return { section, cle, poses: creditsPoses(grille, cle) };
  });

/**
 * Place chaque cours dans la colonne de son trimestre (ordre de la grille) et trace les lignes PRE et CO. Un cours choisi
 * se place juste avant la case qu'il remplit ; ce qui n'a pas de trimestre s'affiche ailleurs.
 */
export function disposer(grille: GrilleAffichee): Disposition {
  const positions = [...grille.cours, ...grille.sectionsVides].flatMap((x) => (x.position ? [x.position] : []));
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
  /** Chaque cours a sa voie parmi trois, pour que deux lignes du même couloir ne se confondent pas. */
  const voies = new Map<string, number>();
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
  const placerCours = (cours: CoursAffiche) => {
    if (!cours.position) return;
    const p = placer(cours.position);
    ou.set(cours.sigle, p);
    noeuds.push({ genre: 'cours', cours, x: p.x, y: p.y, texteHorsGraphe: texteHorsGraphe(cours, grille) });
  };
  for (const cours of grille.cours) if (!cours.case) placerCours(cours);
  for (const s of sectionsPlacees(grille)) {
    if (!s.section.position) continue;
    for (const cours of grille.cours) if (cours.case === s.cle) placerCours(cours);
    const p = placer(s.section.position);
    noeuds.push({ genre: 'section', ...s, x: p.x, y: p.y });
  }

  const voieDe = (sigle: string) => {
    if (!voies.has(sigle)) voies.set(sigle, ((voies.size % 3) - 1) * VOIE);
    return voies.get(sigle)!;
  };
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
          aretes.push({ de: sigle, vers: cours.sigle, type, chemin: trace(de, vers, voieDe(sigle)) });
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
    largeur: colonnes.length ? MARGE * 2 + colonnes.length * pas - ECART_X : 0,
    hauteur: ENTETE + lignesMax * (CARTE.hauteur + ECART_Y),
    annees,
    colonnes,
    noeuds,
    aretes,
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
 * Ligne de la station `a` à la station `b`. Vers une autre colonne : elle descend sous le cours de départ, longe le
 * couloir entre deux rangées, puis monte ou descend dans le couloir qui précède l'arrivée. Dans une même colonne : tout
 * droit d'une station à la suivante, ou par la gauche s'il y en a d'autres entre les deux.
 */
function trace(a: Place, b: Place, voie: number): string {
  if (b.colonne < a.colonne) return trace(b, a, voie);
  const ya = a.y + STATION.y;
  const yb = b.y + STATION.y;
  if (a.colonne === b.colonne) {
    const x = a.x + STATION.x;
    if (Math.abs(a.ligne - b.ligne) === 1) {
      const [haut, bas] = a.y < b.y ? [ya, yb] : [yb, ya];
      return `M${x},${haut + STATION.r}V${bas - STATION.r}`;
    }
    const xg = a.x - VIRAGE;
    const sens = Math.sign(yb - ya);
    return `M${a.x},${ya}Q${xg},${ya} ${xg},${ya + sens * VIRAGE}V${yb - sens * VIRAGE}Q${xg},${yb} ${a.x},${yb}`;
  }
  const xa = a.x + STATION.x;
  const couloir = a.y + CARTE.hauteur + ECART_Y / 2 + voie;
  const xm = b.x - ECART_X / 2 + voie;
  const sens = yb > couloir ? 1 : -1;
  return (
    `M${xa},${ya + STATION.r}V${couloir - VIRAGE}Q${xa},${couloir} ${xa + VIRAGE},${couloir}H${xm - VIRAGE}` +
    `Q${xm},${couloir} ${xm},${couloir + sens * VIRAGE}V${yb - sens * VIRAGE}Q${xm},${yb} ${xm + VIRAGE},${yb}H${b.x}`
  );
}

/** « Trimestre 7 », ou « Automne, année 4 » quand le PDF ne numérote pas ses trimestres. */
export const nomTrimestre = (p: PositionGrille | null): string =>
  p ? (p.libelle ?? `${NOM_TRIMESTRE[p.trimestre]}, année ${p.annee}`) : 'Sans trimestre précis';

/** Titre d'une section à compléter, sans les crédits (affichés à part) ni la mention « Suggestion » du PDF. */
export function titreSection(s: SectionVide): string {
  const titre = s.libelle.replace(/\s*—\s*Suggestion\s*:.*$/, '');
  return titre.replace(/^\d+ (?:cr\.|crédits) (au choix|à option)$/, 'Cours $1');
}
