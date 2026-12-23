import { geoOrthographic } from 'd3-geo';
import type { Feature, MultiPolygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import { contoursDe, tracer, type Vue } from './contours';
import { versVecteur } from './geo';

const RAD = Math.PI / 180;
const ile = (lng: number, lat: number) => [[[lng, lat], [lng, lat + 4], [lng + 4, lat + 4], [lng + 4, lat], [lng, lat]]];
const pays: Feature<MultiPolygon> = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: [ile(125, 35), ile(-50, 10)] } };
const vue: Vue = { face: versVecteur(127, 36), lng: 127 * RAD, lat: 36 * RAD, rayon: 1000, angle: 0.5, x: 400, y: 300 };

function dessiner(v: Vue) {
  const points: [number, number][] = [];
  let fermes = 0;
  const trait = { moveTo: (x: number, y: number) => points.push([x, y]), lineTo: (x: number, y: number) => points.push([x, y]), closePath: () => fermes++ };
  for (const c of contoursDe(pays)) tracer(trait, c, v);
  return { points, fermes };
}

describe('contours', () => {
  it('sépare les îles d’un pays, et ne dessine que celles qui sont à l’écran', () => {
    expect(contoursDe(pays)).toHaveLength(2);
    expect(dessiner(vue).fermes).toBe(1);
  });

  it('place chaque point au même endroit que d3', () => {
    const projection = geoOrthographic().rotate([-127, -36]).scale(1000).translate([400, 300]).clipAngle(90);
    const attendus = pays.geometry.coordinates[0][0].map((p) => projection(p as [number, number])!);
    const { points } = dessiner(vue);
    expect(points).toHaveLength(attendus.length);
    points.forEach(([x, y], i) => {
      expect(x).toBeCloseTo(attendus[i][0], 1);
      expect(y).toBeCloseTo(attendus[i][1], 1);
    });
  });

  it('saute les points qui se confondent à l’écran', () => {
    expect(dessiner({ ...vue, rayon: 2 }).points.length).toBeLessThan(5);
  });
});
