import { ALL_COUNTRIES, countryShortName } from '../logic/countries';
import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldTopology from 'world-atlas/countries-110m.json';
import type { CountryCode, University } from '../../../shared/types';
import './WorldMap.css';

/**
 * Codes numériques ISO 3166 des pays partenaires, tels que les utilise world-atlas.
 * Singapour n’a pas de forme à cette échelle : seuls ses points et son bouton apparaissent.
 */
export const COUNTRY_ISO_NUMERIC: Readonly<Record<CountryCode, string>> = {
  AR: '032', AT: '040', AU: '036', BE: '056', BR: '076', CA: '124', CH: '756', CL: '152', CN: '156',
  CO: '170', CZ: '203', DE: '276', ES: '724', FI: '246', FR: '250', GB: '826', IE: '372', IN: '356',
  IT: '380', JP: '392', KR: '410', LT: '440', LU: '442', MX: '484', MY: '458', NL: '528', NO: '578',
  PL: '616', PT: '620', SE: '752', SG: '702', TH: '764', TW: '158', US: '840', VN: '704', ZA: '710',
};

const CODE_BY_ISO = new Map(Object.entries(COUNTRY_ISO_NUMERIC).map(([code, iso]) => [iso, code as CountryCode]));

/** Pays d’Asie de l’Est : tant que les données ne couvrent qu’eux, la vue reste recadrée sur cette région. */
const EAST_ASIA: ReadonlySet<CountryCode> = new Set(['CN', 'JP', 'KR', 'TW']);
const FIRST_COUNTRIES: readonly CountryCode[] = ['CN', 'JP', 'KR', 'TW'];

const WIDTH = 960;
const HEIGHT = 500;

const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
const toPath = geoPath(projection);

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const EAST_ASIA_BOX: Box = (() => {
  const corners = [
    [62, 58], [175, 58], [62, -12], [175, -12], [118, 58], [118, -12], [62, 23], [175, 23],
  ].map(([lng, lat]) => projection([lng!, lat!])!);
  const xs = corners.map((c) => c[0]!);
  const ys = corners.map((c) => c[1]!);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
})();

/** Le monde entier, quand les données couvrent des pays hors d’Asie de l’Est. */
export const WORLD_BOX: Box = (() => {
  const [[x0, y0], [x1, y1]] = toPath.bounds({ type: 'Sphere' });
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();

interface Shape {
  key: string;
  name: string;
  /** Pays partenaire connu (couvert seulement s’il a au moins une université dans les données). */
  code: CountryCode | null;
  d: string;
  size: [number, number];
  centroid: [number, number] | null;
}

/** Largeur de la carte à l’écran sur un téléphone de 375 px, et taille minimale d’une cible tactile. */
const PHONE_MAP_PX = 340;
const MIN_TARGET_PX = 24;
/** Rayon des points dans la vue d’Asie de l’Est : assez petit pour laisser voir la Corée et Taïwan sous les points. */
const DOT_RADIUS = 2.3;

function layoutFor(box: Box) {
  const unitsPerPx = box.w / PHONE_MAP_PX;
  return {
    hitRadius: Math.max(12, (MIN_TARGET_PX / 2) * unitsPerPx),
    minTarget: MIN_TARGET_PX * unitsPerPx,
    dotRadius: DOT_RADIUS * (box.w / EAST_ASIA_BOX.w),
  };
}

const SHAPES: Shape[] = (() => {
  const topology = worldTopology as unknown as Topology;
  const countries = feature(topology, topology.objects.countries as GeometryCollection<{ name: string }>);
  const shapes: Shape[] = [];
  for (const country of countries.features) {
    const d = toPath(country);
    if (!d) continue;
    const iso = String(country.id ?? '');
    const [[x0, y0], [x1, y1]] = toPath.bounds(country);
    const centroid = toPath.centroid(country);
    shapes.push({
      key: iso || country.properties.name,
      name: country.properties.name,
      code: CODE_BY_ISO.get(iso) ?? null,
      d,
      size: [x1 - x0, y1 - y0],
      centroid: centroid.every(Number.isFinite) ? [centroid[0]!, centroid[1]!] : null,
    });
  }
  return shapes;
})();

/** Ordre des boutons : Chine, Japon, Corée, Taïwan, puis les autres pays par nom. */
function compareCountries(a: CountryCode, b: CountryCode): number {
  const ia = FIRST_COUNTRIES.indexOf(a);
  const ib = FIRST_COUNTRIES.indexOf(b);
  if (ia !== -1 || ib !== -1) return (ia === -1 ? Infinity : ia) - (ib === -1 ? Infinity : ib);
  return countryShortName(a).localeCompare(countryShortName(b), 'fr');
}

function hasPlausibleCoordinates(u: University): u is University & { lat: number; lng: number } {
  return (
    u.lat !== null &&
    u.lng !== null &&
    Number.isFinite(u.lat) &&
    Number.isFinite(u.lng) &&
    Math.abs(u.lat) <= 90 &&
    Math.abs(u.lng) <= 180 &&
    !(u.lat === 0 && u.lng === 0)
  );
}

function countLabel(count: number): string {
  return `${count} ${count > 1 ? 'universités' : 'université'}`;
}

/**
 * Carte des pays partenaires. Avec `withAllCountries`, un premier bouton « Tous les pays » choisit `ALL_COUNTRIES` :
 * l'outil classe alors les universités du monde entier (cours d'abord).
 */
export function WorldMap({
  universities,
  onSelect,
  withAllCountries = false,
}: {
  universities: University[];
  onSelect: (c: CountryCode) => void;
  withAllCountries?: boolean;
}) {
  const [active, setActive] = useState<CountryCode | null>(null);

  const counts = useMemo(() => {
    const result = new Map<CountryCode, number>();
    for (const u of universities) result.set(u.countryCode, (result.get(u.countryCode) ?? 0) + 1);
    return result;
  }, [universities]);

  /** Les quatre pays d’Asie de l’Est restent toujours proposés ; les autres dès qu’ils ont une université. */
  const covered = useMemo(() => [...new Set([...FIRST_COUNTRIES, ...counts.keys()])].sort(compareCountries), [counts]);
  const eastAsiaOnly = covered.every((code) => EAST_ASIA.has(code));
  const box = eastAsiaOnly ? EAST_ASIA_BOX : WORLD_BOX;
  const layout = layoutFor(box);
  const isCovered = (code: CountryCode | null): code is CountryCode => code !== null && covered.includes(code);
  const coveredShapes = SHAPES.filter((s) => isCovered(s.code));
  const smallShapes = coveredShapes.filter(
    (s) => s.centroid !== null && (s.size[0] < layout.minTarget || s.size[1] < layout.minTarget),
  );

  const dots = useMemo(
    () =>
      universities.flatMap((u) => {
        if (!hasPlausibleCoordinates(u)) return [];
        const point = projection([u.lng, u.lat]);
        return point ? [{ id: u.id, name: u.name, country: u.countryCode, x: point[0], y: point[1] }] : [];
      }),
    [universities],
  );

  const countOf = (code: CountryCode) => counts.get(code) ?? 0;

  const caption = active ? `${countryShortName(active)} · ${countLabel(countOf(active))}` : 'Touche un pays en couleur sur la carte, ou choisis-le ci-dessous.';

  return (
    <section className="worldmap" aria-label="Carte du monde">
      <svg
        className="worldmap__svg"
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <g aria-hidden="true">
          {SHAPES.filter((s) => !isCovered(s.code)).map((s) => (
            <path key={s.key} className="worldmap__land worldmap__land--soon" d={s.d} data-soon="">
              <title>{eastAsiaOnly ? `${s.name} : bientôt` : s.name}</title>
            </path>
          ))}
          {coveredShapes.map((s) => (
            <path
              key={s.key}
              className="worldmap__land worldmap__land--covered"
              d={s.d}
              data-country={s.code!}
              data-active={active === s.code ? 'true' : undefined}
              onClick={() => onSelect(s.code!)}
              onMouseEnter={() => setActive(s.code)}
              onMouseLeave={() => setActive(null)}
              onTouchEnd={() => setActive(null)}
            />
          ))}
          {smallShapes.map((s) => (
            <circle
              key={`hit-${s.key}`}
              className="worldmap__hit"
              cx={s.centroid![0]}
              cy={s.centroid![1]}
              r={layout.hitRadius}
              data-hit={s.code!}
              onClick={() => onSelect(s.code!)}
              onMouseEnter={() => setActive(s.code)}
              onMouseLeave={() => setActive(null)}
              onTouchEnd={() => setActive(null)}
            />
          ))}
          {dots.map((dot) => (
            <circle
              key={dot.id}
              className="worldmap__dot"
              cx={dot.x}
              cy={dot.y}
              r={layout.dotRadius}
              data-university={dot.id}
              data-active={active === dot.country ? 'true' : undefined}
            >
              <title>{dot.name}</title>
            </circle>
          ))}
        </g>
      </svg>

      <p className="worldmap__caption" aria-live="polite">
        {caption}
      </p>

      <ul className="worldmap__buttons">
        {withAllCountries && (
          <li>
            <button
              type="button"
              className="worldmap__button"
              aria-label={`Tous les pays, ${countLabel(universities.length)}`}
              onClick={() => onSelect(ALL_COUNTRIES)}
            >
              <span className="worldmap__button-name">Tous les pays</span>
              <span className="worldmap__button-count">{countLabel(universities.length)}</span>
            </button>
          </li>
        )}
        {covered.map((code) => (
          <li key={code}>
            <button
              type="button"
              className="worldmap__button"
              aria-label={`${countryShortName(code)}, ${countLabel(countOf(code))}`}
              data-active={active === code ? 'true' : undefined}
              onClick={() => onSelect(code)}
              onFocus={() => setActive(code)}
              onBlur={() => setActive(null)}
              onMouseEnter={() => setActive(code)}
              onMouseLeave={() => setActive(null)}
              onTouchEnd={() => setActive(null)}
            >
              <span className="worldmap__button-name">{countryShortName(code)}</span>
              <span className="worldmap__button-count">{countLabel(countOf(code))}</span>
            </button>
          </li>
        ))}
      </ul>
      {eastAsiaOnly && <p className="small">Les autres pays arrivent bientôt.</p>}
    </section>
  );
}
