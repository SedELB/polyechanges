import type { CoursGrille, Exigence, Grille, PositionGrille } from '@shared/mvp';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { CARTE, disposer, ENTETE, texteHorsGraphe } from './disposition';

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

  it('range les colonnes par année puis automne, hiver, été, avec l’intitulé du PDF', () => {
    expect(d.colonnes.map((c) => `${c.annee}-${c.titre}`)).toEqual(['1-Automne', '1-Hiver', '1-Stage', '2-Automne']);
    expect(d.annees.map((a) => a.annee)).toEqual([1, 2]);
    expect(d.annees[0].largeur).toBe(d.colonnes[2].x + CARTE.largeur - d.colonnes[0].x);
  });

  it('place les cours dans leur colonne, dans l’ordre de la grille, puis les sections vides placées', () => {
    const ou = Object.fromEntries(d.noeuds.map((n) => [n.genre === 'cours' ? n.cours.sigle : n.section.libelle, [n.x, n.y]]));
    expect(ou['A1']).toEqual([d.colonnes[0].x, ENTETE]);
    expect(ou['A2'][1]).toBeGreaterThan(ENTETE);
    expect(ou['H1']).toEqual([d.colonnes[1].x, ENTETE]);
    expect(ou['3 crédits au choix'][0]).toBe(d.colonnes[3].x);
    expect(d.noeuds.some((n) => n.genre === 'section' && n.section.libelle === 'Projet intégrateur')).toBe(false);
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

describe('texteHorsGraphe', () => {
  it('écrit les préalables en crédits et les exigences hors grille', () => {
    expect(texteHorsGraphe(grille.cours[4], grille)).toBe('PRE : 55 crédits · CO : YYY2');
    expect(texteHorsGraphe(grille.cours[0], grille)).toBeNull();
  });
});
