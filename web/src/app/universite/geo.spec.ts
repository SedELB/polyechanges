import type { Feature, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import { nomCourt } from '../commun/texte';
import { cadrePays, centre, dansLeCadre, distanceKm, enKm, etendue, lieuxDe, paysContenant, placerNoms, produit, regrouper, versLngLat, versVecteur } from './geo';

const RAD = Math.PI / 180;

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

const lieu = (id: string, lng: number, lat = 0) => ({ id, lng, lat });

describe('vecteurs', () => {
  it('passe d’une position à un vecteur, et revient', () => {
    const [lng, lat] = versLngLat(versVecteur(127, 37.5));
    expect(lng).toBeCloseTo(127, 6);
    expect(lat).toBeCloseTo(37.5, 6);
  });

  it('le produit dit si un point est sur la face visible', () => {
    expect(produit(versVecteur(127, 36), versVecteur(127, 36))).toBeCloseTo(1);
    expect(produit(versVecteur(127, 36), versVecteur(-53, 36))).toBeLessThan(0);
  });
});

describe('regrouper', () => {
  it('range ensemble les universités d’une même ville', () => {
    const l = lieuxDe([lieu('a', 10), lieu('b', 20), lieu('c', 10)]);
    expect(l.map((g) => [g.ids, g.lieux])).toEqual([[['a', 'c'], 1], [['b'], 1]]);
  });

  it('regroupe les endroits proches et garde les autres seuls', () => {
    const g = regrouper(lieuxDe([lieu('a', 0), lieu('b', 2), lieu('c', 40)]), 5 * RAD);
    expect(g.map((x) => [x.ids, x.lieux])).toEqual([[['a', 'b'], 2], [['c'], 1]]);
    expect(versLngLat(g[0].v)[0]).toBeCloseTo(1, 6);
  });

  it('réunit deux groupes dont les centres se rapprochent : aucun repère n’en cache un autre', () => {
    // « c » forme son propre groupe, puis « d » tire le premier groupe vers lui.
    const g = regrouper(lieuxDe([lieu('a', 0), lieu('c', 25), lieu('d', 20)]), 24 * RAD);
    expect(g.map((x) => x.ids)).toEqual([['a', 'd', 'c']]);
  });

  it('sépare les endroits quand le zoom resserre le seuil', () => {
    const l = lieuxDe([lieu('a', 0), lieu('b', 3)]);
    expect(regrouper(l, 5 * RAD)).toHaveLength(1);
    expect(regrouper(l, 1 * RAD)).toHaveLength(2);
  });
});

describe('placerNoms', () => {
  const nom = (cle: string, x: number, y: number) => ({ cle, x, y, l: 100, h: 20 });

  it('met un nom à droite de son point, sinon à gauche, en dessous ou au-dessus', () => {
    const noms = placerNoms([nom('a', 200, 100), nom('b', 205, 100), nom('c', 205, 102)], [], 10);
    expect(noms.get('a')).toMatchObject({ x: 210, y: 90 });
    expect(noms.get('b')).toMatchObject({ x: 95, y: 90 });
    expect(noms.get('c')).toMatchObject({ x: 155, y: 112 });
  });

  it('se tait plutôt que de cacher un repère ou un autre nom ; son propre repère ne le gêne pas', () => {
    const partout = { x: 0, y: 0, l: 500, h: 500 };
    expect(placerNoms([nom('a', 200, 100)], [partout], 10).size).toBe(0);
    expect(placerNoms([nom('a', 200, 100)], [{ ...partout, cle: 'a' }], 10).size).toBe(1);
  });
});

describe('nomCourt', () => {
  it('garde un nom court, et raccourcit un long en gardant son sigle', () => {
    expect(nomCourt('Aalto University')).toBe('Aalto University');
    expect(nomCourt('Korea Advanced Institute of Science and Technology (KAIST)')).toMatch(/^Korea Advanced.*… KAIST$/);
    for (const n of ['Universidad Politécnica de Madrid- Escuela Técnica Superior - ETSIDI', 'École nationale supérieure des techniques avancées'])
      expect(nomCourt(n).length, n).toBeLessThanOrEqual(34);
  });
});

describe('géographie', () => {
  it('mesure l’étendue et le centre de points', () => {
    expect(etendue([[0, 0], [0, 90]])).toBeCloseTo(Math.PI / 2);
    expect(centre([[120, 30], [130, 40]])).toEqual([125, 35]);
  });

  it('mesure une distance en kilomètres, et l’arrondit pour l’écrire', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 90, lng: 0 })).toBeCloseTo(10_007.5, 0);
    expect([0, 9.9, 44, 996, 1149, 7380].map((d) => enKm(d).replace(/\s/g, ' '))).toEqual(['moins de 10 km', 'moins de 10 km', '40 km', '1 000 km', '1 100 km', '7 400 km']);
  });

  it('trouve le pays qui contient un point et le cadre', () => {
    expect(paysContenant([carre], [[0, 0], [125, 35]])).toBe(carre);
    expect(paysContenant([carre], [[0, 0]])).toBeNull();
    const c = cadrePays(carre);
    expect(c.centre[0]).toBeCloseTo(125, 0);
    expect(c.etendue).toBeGreaterThan(0.1);
  });
});

describe('dansLeCadre', () => {
  it('laisse un nom qui tient, et remonte celui qui serait coupé au bord', () => {
    const r = { x: 100, y: 89, l: 150, h: 26 };
    expect(dansLeCadre(r, 100, 400)).toBe(r);
    expect(dansLeCadre(r, 100, 200)).toEqual({ x: 46, y: 62, l: 150, h: 26 });
    expect(dansLeCadre({ ...r, x: -10 }, 100, 400).x).toBe(4);
  });
});
