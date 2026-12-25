import { geoDistance } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { versVecteur } from './geo';
import { DEPART, ligneVers, troncons, vueDe } from './route';

const SEOUL: [number, number] = [126.98, 37.57];
const PARIS: [number, number] = [2.35, 48.85];

describe('la ligne de Montréal à une université', () => {
  it('part de Montréal et arrive à l’université, au sol des deux côtés', () => {
    const l = ligneVers(PARIS);
    const [a, b] = [l[0], l.at(-1)!];
    expect(geoDistance(a.lngLat, DEPART)).toBeCloseTo(0);
    expect(geoDistance(b.lngLat, PARIS)).toBeCloseTo(0);
    expect([a.hauteur, b.hauteur].map((h) => h.toFixed(5))).toEqual(['1.00000', '1.00000']);
  });

  it('monte plus haut quand l’université est plus loin', () => {
    const haut = (c: [number, number]) => Math.max(...ligneVers(c).map((e) => e.hauteur));
    expect(haut(SEOUL)).toBeGreaterThan(haut(PARIS));
  });

  it.each([['Séoul', SEOUL], ['Paris', PARIS], ['Santiago', [-70.65, -33.45] as [number, number]], ['Sydney', [151.2, -33.87] as [number, number]]])(
    'se voit en entier depuis sa vue : %s',
    (_, cible) => {
      const face = versVecteur(...vueDe(cible));
      const devant = troncons(ligneVers(cible), face, 1, true);
      expect(devant).toHaveLength(1);
      expect(devant[0]).toHaveLength(ligneVers(cible).length);
      expect(troncons(ligneVers(cible), face, 1, false)).toEqual([]);
    },
  );

  it('avance avec la part tracée, et se coupe au bord du globe', () => {
    const l = ligneVers(SEOUL);
    expect(troncons(l, versVecteur(...vueDe(SEOUL)), 0.5, true)[0]).toHaveLength(37);
    const face = versVecteur(...DEPART);
    const [devant, derriere] = [troncons(l, face, 1, true).flat().length, troncons(l, face, 1, false).flat().length];
    expect(devant).toBeGreaterThan(0);
    expect(derriere).toBeGreaterThan(0);
    expect(devant + derriere).toBe(l.length);
  });
});
