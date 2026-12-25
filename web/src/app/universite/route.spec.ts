import { geoDistance, geoOrthographic } from 'd3-geo';
import { describe, expect, it } from 'vitest';
import { versVecteur } from './geo';
import { DEPART, ligneVers, resserrer, troncons, vueDe, zoomLigne } from './route';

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

  it('le globe recule pour que la ligne la plus haute tienne dans le cadre', () => {
    const etapes = ligneVers(SEOUL);
    // Vue du sud : le sommet de la ligne, près du pôle, dépasse du globe.
    const face: [number, number] = [DEPART[0], -10];
    const large = zoomLigne(etapes, face, 100, 300, 300);
    const serre = zoomLigne(etapes, face, 100, 105, 105);
    expect(large).toBe(1);
    expect(serre).toBeLessThan(1);
    const projeter = geoOrthographic().scale(100 * serre).translate([0, 0]).rotate([-face[0], -face[1]]);
    for (const e of etapes) for (const v of projeter(e.lngLat)!) expect(Math.abs(v * e.hauteur)).toBeLessThanOrEqual(105.001);
  });

  it('baisse la ligne qui sortirait du cadre, et seulement celle-là', () => {
    expect(resserrer([{ dx: 0, dy: 80, hauteur: 1.2 }], 100, 100)).toBe(1);
    const reste = resserrer([{ dx: 0, dy: -90, hauteur: 1.3 }, { dx: 10, dy: 0, hauteur: 1.1 }], 100, 100);
    expect(90 * (1 + 0.3 * reste)).toBeCloseTo(100);
    expect(resserrer([{ dx: 0, dy: 120, hauteur: 1.3 }], 100, 100)).toBe(0);
  });
});
