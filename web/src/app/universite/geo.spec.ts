import type { Feature, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import { cadrePays, centre, estVisible, etendue, paysContenant, regrouper } from './geo';

/** Un carré de 10° sur 10° (sens des aiguilles d'une montre, comme les contours de world-atlas). */
const carre: Feature<Polygon> = {
  type: 'Feature',
  properties: { name: 'Carré' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [120, 30],
        [120, 40],
        [130, 40],
        [130, 30],
        [120, 30],
      ],
    ],
  },
};

describe('regrouper', () => {
  it('regroupe les points proches et garde les autres seuls', () => {
    const g = regrouper(
      [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 10, y: 0 },
        { id: 'c', x: 100, y: 0 },
      ],
      24,
    );
    expect(g).toEqual([
      { ids: ['a', 'b'], x: 5, y: 0 },
      { ids: ['c'], x: 100, y: 0 },
    ]);
  });

  it('réunit deux groupes dont les centres se rapprochent : aucun marqueur n’en cache un autre', () => {
    // « c » forme son propre groupe, puis « d » tire le premier groupe vers lui.
    const g = regrouper([{ id: 'a', x: 0, y: 0 }, { id: 'c', x: 25, y: 0 }, { id: 'd', x: 20, y: 0 }], 24);
    expect(g).toEqual([{ ids: ['a', 'd', 'c'], x: 15, y: 0 }]);
  });

  it('sépare les points quand le zoom les éloigne', () => {
    expect(regrouper([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 30, y: 0 }], 24)).toHaveLength(2);
  });
});

describe('géographie', () => {
  it('dit si un point est sur la face visible', () => {
    expect(estVisible([-127, -36], 127, 36)).toBe(true);
    expect(estVisible([-127, -36], -53, -36)).toBe(false);
  });

  it('mesure l’étendue et le centre de points', () => {
    expect(etendue([[0, 0], [0, 90]])).toBeCloseTo(Math.PI / 2);
    expect(centre([[120, 30], [130, 40]])).toEqual([125, 35]);
  });

  it('trouve le pays qui contient un point et le cadre', () => {
    expect(paysContenant([carre], [[0, 0], [125, 35]])).toBe(carre);
    expect(paysContenant([carre], [[0, 0]])).toBeNull();
    const c = cadrePays(carre);
    expect(c.centre[0]).toBeCloseTo(125, 0);
    expect(c.etendue).toBeGreaterThan(0.1);
  });
});
