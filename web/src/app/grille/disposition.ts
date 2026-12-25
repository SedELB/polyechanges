import type { PositionGrille, SectionVide, Trimestre } from '@shared/mvp';
import { type CoursAffiche, type Emplacement, emplacementsDe, type GrilleAffichee } from './auChoix';
import { estHorsGrille, texteExigence } from './regles';

/** Géométrie du plan, en px : la largeur d'un cours, et l'espace libre entre les colonnes et entre les rangées, où passent les lignes. */
export interface Mesures {
  largeur: number;
  ecartX: number;
  ecartY: number;
  /** Lignes de texte sous le sigle : une seule quand l'écran est bas. */
  lignes: 1 | 2;
}

export const MESURES: Mesures = { largeur: 148, ecartX: 28, ecartY: 28, lignes: 2 };
/** Centre de la station dans la place du cours, et son rayon. */
export const STATION = { x: 12, y: 12, r: 12 } as const;
const MARGE = 12;
/** Hauteur des titres de colonne. */
export const ENTETE = 60;
/** Rayon des virages, décalage entre deux lignes parallèles dans le même couloir, et ce qui les sépare au moins d'un texte. */
const VIRAGE = 6;
const VOIE = 4;
const RETRAIT = 4.5;
/** Hauteur du sigle, et d'une ligne de texte (`--t-petit` × 1,25). */
const TETE = 24;
const LIGNE = 16.25;

const borner = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.floor(v)));

/** Hauteur d'un cours qui a ce nombre de lignes sous son sigle. */
export const hauteurCours = (lignes: number): number => Math.ceil(TETE + lignes * LIGNE);

/**
 * Les mesures qui font tenir tout le plan dans la place disponible, sans descendre sous une taille lisible. `rangees`
 * donne les lignes de texte de chaque rangée : ce qui reste de hauteur va aux espaces entre elles.
 */
export function mesurer(largeur: number, hauteur: number, colonnes: number, rangees: (lignes: Mesures['lignes']) => readonly number[]): Mesures {
  const n = rangees(2).length;
  if (largeur <= 0 || colonnes === 0 || n === 0) return MESURES;
  const ecartX = largeur / colonnes < 175 ? 28 : 36;
  const pasX = borner((largeur - 2 * MARGE + ecartX) / colonnes, 120 + ecartX, 228 + ecartX);
  const ecart = (lignes: Mesures['lignes']) => (hauteur - ENTETE - rangees(lignes).reduce((t, l) => t + hauteurCours(l), 0)) / n;
  const lignes = ecart(2) >= 20 ? 2 : 1;
  return { largeur: pasX - ecartX, ecartX, ecartY: borner(ecart(lignes), 12, 64), lignes };
}

const ORDRE_TRIMESTRE: Record<Trimestre, number> = { automne: 0, hiver: 1, ete: 2 };
const NOM_TRIMESTRE: Record<Trimestre, string> = { automne: 'Automne', hiver: 'Hiver', ete: 'Été' };

/** Ce qui occupe une place du plan : un cours de la grille officielle, ou un emplacement à remplir (rempli ou non). */
export type Element = { cours: CoursAffiche; emplacement: Emplacement | null } | { cours: null; emplacement: Emplacement };

export interface Trimestres {
  annee: number;
  trimestre: Trimestre;
  /** Intitulé du PDF s'il y en a un, sinon « Automne 7 ». */
  titre: string;
  credits: number;
  elements: Element[];
  /** Les cours qu'un clic sur le titre coche : ceux du trimestre, sans le stage d'été ni les cours libres (jamais « complétés »). */
  sigles: string[];
}

const cleColonne = (p: PositionGrille) => `${p.annee}-${p.trimestre}`;
const numerote = ({ annee, trimestre }: PositionGrille): string =>
  trimestre === 'ete' ? `Été, année ${annee}` : `${NOM_TRIMESTRE[trimestre]} ${2 * annee - (trimestre === 'automne' ? 1 : 0)}`;

/** « Trimestre 7 », ou « Automne 7 » quand le PDF ne donne pas de nom à la colonne. */
export const nomTrimestre = (p: PositionGrille): string => p.libelle ?? numerote(p);

export const estStage = (c: CoursAffiche): boolean => c.position.trimestre === 'ete';

/**
 * Les trimestres de la grille et ce qu'ils contiennent : les cours officiels, puis les emplacements, rangés par genre. Le
 * stage d'été se met au bas de l'hiver qui le précède : il ne prend pas une colonne à lui seul.
 */
export function trimestresDe(grille: GrilleAffichee): Trimestres[] {
  const officiels = grille.cours.filter((c) => !c.case);
  const emplacements = emplacementsDe(grille);
  const hivers = new Set([...officiels, ...emplacements].filter((x) => x.position.trimestre === 'hiver').map((x) => x.position.annee));
  const colonneDe = (p: PositionGrille): PositionGrille =>
    p.trimestre === 'ete' && hivers.has(p.annee) ? { ...p, trimestre: 'hiver', libelle: null } : p;

  const colonnes = new Map<string, { position: PositionGrille; titre: string | null; elements: Element[]; stages: Element[] }>();
  const ajouter = (position: PositionGrille, e: Element) => {
    const p = colonneDe(position);
    const cle = cleColonne(p);
    const col = colonnes.get(cle) ?? { position: p, titre: null, elements: [], stages: [] };
    col.titre ??= p.libelle;
    (position.trimestre === 'ete' ? col.stages : col.elements).push(e);
    colonnes.set(cle, col);
  };
  for (const cours of officiels) ajouter(cours.position, { cours, emplacement: null });
  for (const emplacement of emplacements) ajouter(emplacement.position, { cours: emplacement.cours, emplacement });

  return [...colonnes.values()]
    .sort((a, b) => a.position.annee - b.position.annee || ORDRE_TRIMESTRE[a.position.trimestre] - ORDRE_TRIMESTRE[b.position.trimestre])
    .map(({ position, titre, elements, stages }) => ({
      annee: position.annee,
      trimestre: position.trimestre,
      titre: titre ?? numerote(position),
      credits: elements.reduce((t, e) => t + (e.cours?.credits ?? e.emplacement?.credits ?? 0), 0),
      elements: [...elements, ...stages],
      sigles: elements.flatMap((e) => (e.cours && !e.cours.sansCours ? [e.cours.sigle] : [])),
    }));
}

export interface Colonne extends Trimestres {
  x: number;
}

/** `lignes` : les lignes de texte que sa rangée laisse sous le sigle. */
export type Noeud = Element & { x: number; y: number; hauteur: number; lignes: number; texteHorsGraphe: string | null };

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
  colonnes: Colonne[];
  noeuds: Noeud[];
  aretes: Arete[];
}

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

/** Les lignes de texte de chaque rangée : ses titres, et une de plus si l'un de ses cours a quelque chose à écrire dessous. */
export function lignesDesRangees(grille: GrilleAffichee, trimestres: readonly Trimestres[], lignes: Mesures['lignes']): number[] {
  const besoin = (e: Element | undefined): number => {
    // Une case garde sa taille, vide ou remplie : la remplir ne déplace rien.
    if (!e?.cours || e.emplacement) return lignes;
    const dessous = e.cours.credits === null || texteHorsGraphe(e.cours, grille) !== null;
    return (estStage(e.cours) ? 1 : lignes) + (dessous ? 1 : 0);
  };
  const rangees = Math.max(0, ...trimestres.map((t) => t.elements.length));
  return Array.from({ length: rangees }, (_, r) => Math.max(lignes, ...trimestres.map((t) => besoin(t.elements[r]))));
}

/** Place chaque élément dans la colonne de son trimestre et trace les lignes PRE et CO. */
export function disposer(grille: GrilleAffichee, mesures: Mesures = MESURES, trimestres = trimestresDe(grille)): Disposition {
  const pas = mesures.largeur + mesures.ecartX;
  let bas = ENTETE;
  const rangees = lignesDesRangees(grille, trimestres, mesures.lignes).map((lignes) => {
    const hauteur = hauteurCours(lignes);
    const y = bas;
    bas += hauteur + mesures.ecartY;
    return { y, hauteur, lignes };
  });
  const colonnes: Colonne[] = trimestres.map((t, i) => ({ ...t, x: MARGE + i * pas }));
  const noeuds: Noeud[] = [];
  const ou = new Map<string, Place>();
  for (const [colonne, { x, elements }] of colonnes.entries()) {
    for (const [ligne, e] of elements.entries()) {
      const rangee = rangees[ligne];
      if (e.cours) ou.set(e.cours.sigle, { x, y: rangee.y, bas: rangee.y + rangee.hauteur, colonne, ligne });
      noeuds.push({ ...e, x, ...rangee, texteHorsGraphe: e.cours && texteHorsGraphe(e.cours, grille) });
    }
  }

  /** Chaque cours a sa voie parmi trois, pour que deux lignes du même couloir ne se confondent pas. */
  const voies = new Map<string, number>();
  const voieDe = (sigle: string) => {
    if (!voies.has(sigle)) voies.set(sigle, (voies.size % 3) - 1);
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
          aretes.push({ de: sigle, vers: cours.sigle, type, chemin: trace(de, vers, voieDe(sigle), mesures) });
        }
      }
    }
  }

  return {
    largeur: colonnes.length ? MARGE * 2 + colonnes.length * pas - mesures.ecartX : 0,
    hauteur: bas,
    colonnes,
    noeuds,
    aretes,
  };
}

/** Place d'une carte : coordonnées, bas de la carte, colonne et rang dans la colonne. */
interface Place {
  x: number;
  y: number;
  bas: number;
  colonne: number;
  ligne: number;
}

/**
 * Ligne de la station `a` à la station `b`. Vers une autre colonne : elle descend sous le cours de départ, longe le
 * couloir entre deux rangées, puis monte ou descend dans le couloir qui précède l'arrivée. Dans une même colonne : tout
 * droit d'une station à la suivante, ou par la gauche s'il y en a d'autres entre les deux. `voie` vaut -1, 0 ou 1.
 */
function trace(a: Place, b: Place, voie: number, m: Mesures): string {
  if (b.colonne < a.colonne) return trace(b, a, voie, m);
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
  const couloir = a.bas + m.ecartY / 2 + voie * Math.min(VOIE, m.ecartY / 2 - RETRAIT);
  const xm = b.x - m.ecartX / 2 + voie * VOIE;
  const sens = yb > couloir ? 1 : -1;
  return (
    `M${xa},${ya + STATION.r}V${couloir - VIRAGE}Q${xa},${couloir} ${xa + VIRAGE},${couloir}H${xm - VIRAGE}` +
    `Q${xm},${couloir} ${xm},${couloir + sens * VIRAGE}V${yb - sens * VIRAGE}Q${xm},${yb} ${xm + VIRAGE},${yb}H${b.x}`
  );
}

/** Titre d'une case, sans les crédits (affichés à part) ni la mention « Suggestion » du PDF. */
export function titreSection(s: SectionVide): string {
  const titre = s.libelle.replace(/\s*—\s*Suggestion\s*:.*$/, '').replace(/\s*\(\d+ (?:cr\.|crédits)\)/g, '');
  if (s.type === 'projet-integrateur') return 'Projet intégrateur';
  if (s.type === 'orientations' && /^Orientation/.test(titre)) return 'Orientation';
  if (s.type === 'specialises')
    return /filière classique/i.test(titre) ? 'Cours spécialisé' : /obligatoire/i.test(titre) ? 'Concentration, obligatoire' : 'Cours de concentration';
  return titre.replace(/^\d+ (?:cr\.|crédits) (au choix|à option)$/, 'Cours $1');
}
