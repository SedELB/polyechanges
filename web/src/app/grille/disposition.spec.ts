import type { CoursGrille, Exigence, Grille, PositionGrille, SectionVide } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { disposer, ENTETE, mesurer, MESURES, texteHorsGraphe, titreSection, trimestresDe } from './disposition';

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
    expect(ou['3 crédits au choix']).toEqual([d.colonnes[2].x, ENTETE + MESURES.hauteur + MESURES.ecartY]);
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

  it('donne une grille vide sans colonne', () => {
    expect(disposer({ ...GRILLE, cours: [], sectionsVides: [] })).toMatchObject({ largeur: 0, colonnes: [], noeuds: [] });
  });
});

describe('mesurer', () => {
  /** Ce que prend une grille de 8 trimestres et 7 rangées, dans la place donnée. */
  const encombrement = (largeur: number, hauteur: number) => {
    const m = mesurer(largeur, hauteur, 8, 7);
    return { m, largeur: 32 + 8 * (m.largeur + m.ecartX) - m.ecartX, hauteur: ENTETE + 7 * (m.hauteur + m.ecartY) };
  };

  it('fait tenir toute la grille en Full HD et sur un portable, sans défiler', () => {
    for (const [l, h] of [[1888, 700], [1500, 560]]) {
      const e = encombrement(l, h);
      expect(e.largeur).toBeLessThanOrEqual(l);
      expect(e.hauteur).toBeLessThanOrEqual(h);
    }
  });

  it('ne descend pas sous une taille lisible, et ne s’étire pas sans fin', () => {
    expect(encombrement(600, 200).m).toMatchObject({ largeur: 120, hauteur: 54 });
    expect(encombrement(4000, 3000).m).toMatchObject({ largeur: 228, hauteur: 88 });
    expect(mesurer(0, 0, 8, 7)).toBe(MESURES);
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
