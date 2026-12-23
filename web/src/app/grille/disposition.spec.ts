import type { CoursGrille, Exigence, Grille, PositionGrille, SectionVide } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { disposer, ENTETE, hauteurCours, mesurer, MESURES, STATION, texteHorsGraphe, titreSection, trimestresDe } from './disposition';

const pos = (annee: number, trimestre: PositionGrille['trimestre'], libelle: string | null = null): PositionGrille => ({
  annee,
  trimestre,
  libelle,
});
const cours = (sigle: string, position: PositionGrille, prealables: Exigence[] = [], corequis: Exigence[] = []): CoursGrille => ({
  ...GRILLE.cours[0],
  sigle,
  position,
  prealables,
  corequis,
});
const pre = (...sigles: string[]): Exigence => ({ type: 'cours', sigles });

const grille: Grille = {
  ...GRILLE,
  cours: [
    cours('H1', pos(1, 'hiver')),
    cours('A1', pos(1, 'automne')),
    cours('A2', pos(1, 'automne'), [pre('H1')]),
    cours('S', pos(1, 'ete', 'Stage')),
    cours('B', pos(2, 'automne'), [pre('A1', 'ZZZ1'), { type: 'credits', credits: 55 }], [pre('H1'), pre('YYY2')]),
  ],
  sectionsVides: [
    { type: 'choix', libelle: '3 crédits au choix', credits: 3, position: pos(2, 'automne') },
    { type: 'projet-integrateur', libelle: 'Projet intégrateur', credits: null, position: null },
  ],
};

describe('disposer', () => {
  const d = disposer(grille);

  it('range les colonnes par année puis automne et hiver ; le stage d’été ferme l’hiver qui le précède', () => {
    expect(d.colonnes.map((c) => `${c.annee}-${c.titre}`)).toEqual(['1-Automne 1', '1-Hiver 2', '2-Automne 3', '4-Automne 7']);
    expect(d.colonnes[1].elements.map((e) => e.cours?.sigle)).toEqual(['H1', 'S']);
    expect(d.colonnes[1].sigles).toEqual(['H1']);
    expect(d.colonnes[1].credits).toBe(3);
    const sansHiver = trimestresDe({ ...grille, cours: [cours('S', pos(1, 'ete', 'Stage'))], sectionsVides: [] });
    expect(sansHiver.map((c) => c.titre)).toEqual(['Stage']);
  });

  it('place les cours dans leur colonne, dans l’ordre de la grille, puis les sections vides placées', () => {
    const ou = Object.fromEntries(d.noeuds.map((n) => [n.cours?.sigle ?? n.emplacement?.section.libelle, [n.x, n.y]]));
    expect(ou['A1']).toEqual([d.colonnes[0].x, ENTETE]);
    expect(ou['A2'][1]).toBeGreaterThan(ENTETE);
    expect(ou['H1']).toEqual([d.colonnes[1].x, ENTETE]);
    expect(ou['3 crédits au choix']).toEqual([d.colonnes[2].x, ENTETE + hauteurCours(3) + MESURES.ecartY]);
    expect(ou['Projet intégrateur']).toEqual([d.colonnes[3].x, ENTETE]);
  });

  it('trace une flèche par sigle présent dans la grille, PRE et CO', () => {
    expect(d.aretes.map((a) => `${a.de}>${a.vers}:${a.type}`)).toEqual(['H1>A2:pre', 'A1>B:pre', 'H1>B:co']);
    expect(d.aretes.every((a) => a.chemin.startsWith('M'))).toBe(true);
  });

  it('trace une flèche vers l’arrière et dans une même colonne sans erreur', () => {
    const g: Grille = { ...grille, cours: [cours('X', pos(1, 'automne')), cours('Y', pos(1, 'automne'), [], [pre('X', 'Z')]), cours('Z', pos(2, 'automne'))] };
    expect(disposer(g).aretes.map((a) => `${a.de}>${a.vers}`)).toEqual(['X>Y', 'Z>Y']);
  });

  it('ne donne une ligne de texte de plus qu’aux rangées qui en ont besoin, pareil pour toutes les cartes de la rangée', () => {
    // B a « PRE : 55 crédits » ; la rangée suivante n'a que des titres.
    expect(d.noeuds.map((n) => [n.y, n.lignes, n.hauteur])).toEqual(
      d.noeuds.map((n) => (n.y === ENTETE ? [ENTETE, 3, hauteurCours(3)] : [ENTETE + hauteurCours(3) + MESURES.ecartY, 2, hauteurCours(2)])),
    );
  });

  it('aucune ligne ne touche un texte, même mise en avant, à toutes les tailles', () => {
    // Six colonnes de quatre cours, chacun préalable de tous ceux des colonnes suivantes et du dernier de la sienne.
    const colonnes = [1, 2, 3].flatMap((a) => [pos(a, 'automne'), pos(a, 'hiver')]);
    const sigles = colonnes.map((_, c) => [0, 1, 2, 3].map((l) => `C${c}${l}`));
    const dense: Grille = {
      ...grille,
      sectionsVides: [],
      cours: colonnes.flatMap((p, c) =>
        sigles[c].map((s, l) => cours(s, p, [...sigles.slice(0, c).flat(), ...(l === 3 ? sigles[c].slice(0, 3) : [])].map((x) => pre(x)))),
      ),
    };
    for (const [l, h] of [[1888, 900], [1315, 630], [1470, 470], [1100, 250]]) {
      const m = mesurer(l, h, 6, (lignes) => Array<number>(4).fill(lignes));
      const { aretes, noeuds } = disposer(dense, m);
      expect(aretes.length).toBeGreaterThan(200);
      for (const a of aretes) {
        // Les virages restent dans le rectangle de leurs deux bouts.
        const points = [...a.chemin.matchAll(/([MVHQ])([^MVHQ]+)/g)].reduce<[number, number][]>((pts, [, type, reste]) => {
          const n = reste.trim().split(/[ ,]+/).map(Number);
          const [x, y] = pts.at(-1) ?? [0, 0];
          return [...pts, type === 'V' ? [x, n[0]] : type === 'H' ? [n[0], y] : ([n.at(-2)!, n.at(-1)!] as [number, number])];
        }, []);
        for (const [i, [x2, y2]] of points.entries()) {
          if (i === 0) continue;
          const [x1, y1] = points[i - 1];
          // Demi-épaisseur d'une ligne mise en avant : 2,5 px.
          const [g, dr, haut, bas] = [Math.min(x1, x2) - 2.5, Math.max(x1, x2) + 2.5, Math.min(y1, y2) - 2.5, Math.max(y1, y2) + 2.5];
          const touche = noeuds.find((n) => dr > n.x + STATION.x + STATION.r && g < n.x + m.largeur && bas > n.y && haut < n.y + n.hauteur);
          expect(touche && `${a.de}>${a.vers} touche ${touche.cours?.sigle} (${l}×${h})`).toBeUndefined();
        }
      }
    }
  });

  it('donne une grille vide sans colonne', () => {
    expect(disposer({ ...GRILLE, cours: [], sectionsVides: [] })).toMatchObject({ largeur: 0, colonnes: [], noeuds: [] });
  });
});

describe('mesurer', () => {
  /** Ce que prend une grille de 8 trimestres et 7 rangées, dans la place donnée. */
  const encombrement = (largeur: number, hauteur: number) => {
    const rangees = (lignes: number) => Array<number>(7).fill(lignes);
    const m = mesurer(largeur, hauteur, 8, rangees);
    return { m, largeur: 24 + 8 * (m.largeur + m.ecartX) - m.ecartX, hauteur: ENTETE + 7 * (hauteurCours(m.lignes) + m.ecartY) };
  };

  it('fait tenir toute la grille en Full HD et sur un portable, sans défiler', () => {
    for (const [l, h] of [[1888, 700], [1500, 560], [1315, 630], [1250, 440]]) {
      const e = encombrement(l, h);
      expect(e.largeur).toBeLessThanOrEqual(l);
      expect(e.hauteur).toBeLessThanOrEqual(h);
    }
  });

  it('garde les titres sur deux lignes tant que l’espace entre les rangées suffit', () => {
    expect(encombrement(1315, 630).m).toMatchObject({ lignes: 2, ecartY: 24 });
    expect(encombrement(1315, 560).m).toMatchObject({ lignes: 1, ecartY: 30 });
  });

  it('ne descend pas sous une taille lisible, et ne s’étire pas sans fin', () => {
    expect(encombrement(600, 200).m).toEqual({ largeur: 120, ecartX: 28, ecartY: 12, lignes: 1 });
    expect(encombrement(4000, 3000).m).toEqual({ largeur: 228, ecartX: 36, ecartY: 64, lignes: 2 });
    expect(mesurer(0, 0, 8, () => [2])).toBe(MESURES);
    expect(mesurer(1888, 700, 8, () => [])).toBe(MESURES);
  });
});

describe('titreSection', () => {
  const titre = (type: SectionVide['type'], libelle: string) => titreSection({ type, libelle, credits: 3, position: null });
  it('garde l’essentiel du libellé du PDF', () => {
    expect(titre('choix', '3 cr. au choix')).toBe('Cours au choix');
    expect(titre('choix', '6 crédits à option')).toBe('Cours à option');
    expect(titre('orientations', 'Orientation — Suggestion : 3 / 6 cr.')).toBe('Orientation');
    expect(titre('specialises', 'Cours spécialisés obligatoires (6 cr.)')).toBe('Concentration, obligatoire');
    expect(titre('specialises', 'Cours spécialisés — filière classique')).toBe('Cours spécialisé');
    expect(titre('projet-integrateur', 'Projet intégrateur final en génie logiciel')).toBe('Projet intégrateur');
  });
});

describe('texteHorsGraphe', () => {
  it('écrit les préalables en crédits et les exigences hors grille', () => {
    expect(texteHorsGraphe(grille.cours[4], grille)).toBe('PRE : 55 crédits · CO : YYY2');
    expect(texteHorsGraphe(grille.cours[0], grille)).toBeNull();
  });
});
