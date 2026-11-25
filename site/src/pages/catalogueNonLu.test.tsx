import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '../../../shared/types';
import type { SiteData } from '../../../shared/siteData';
import { PAGES } from '../registry';
import { ToolStateProvider } from '../toolState';
import { expectNoForbiddenWords } from '../test/forbiddenWords';

/**
 * État « catalogue non encore lu » : la fusion MoveOn (`npm run partners:moveon -- --write`) ajoute 121 universités
 * sans cours, sans système de crédits, sans site ni catalogue, et 13 sans coordonnées. Chaque page doit tenir sur ces
 * données avant qu’elles soient publiées.
 */
const published: SiteData = {
  meta: JSON.parse(readFileSync('site/public/data/meta.json', 'utf8')),
  universities: JSON.parse(readFileSync('site/public/data/universities.json', 'utf8')),
  polyCourses: JSON.parse(readFileSync('site/public/data/poly-courses.json', 'utf8')),
  hostCourses: JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')),
  matches: JSON.parse(readFileSync('site/public/data/matches.json', 'utf8')),
  notions: JSON.parse(readFileSync('site/public/data/notions.json', 'utf8')),
};

const COUNTRIES = ['FR', 'DE', 'CH', 'BE', 'ES', 'IT', 'SE', 'NL', 'BR', 'MX', 'SG', 'ZA', 'AU', 'GB', 'JP', 'KR'];

/** Même forme que `mergeDashboard` (pipeline/partners/dashboardRegistry.ts) pour une université ajoutée. */
function unread(i: number): University {
  const countryCode = COUNTRIES[i % COUNTRIES.length];
  const withCoordinates = i % 10 !== 0;
  return {
    id: `universite-${i}-${countryCode.toLowerCase()}`,
    name: `Université ${i}`,
    moveOnName: `Université ${i}`,
    countryCode,
    city: i % 7 === 0 ? '' : `Ville ${i}`,
    lat: withCoordinates ? 10 + (i % 50) : null,
    lng: withCoordinates ? -20 + i : null,
    website: '',
    catalogUrl: null,
    creditSystem: null,
    contactHoursPerCredit: null,
    terms: { fall: null, spring: null },
    restrictions: null,
    exchangeContact: null,
    catalogPublic: true,
    provenance: {},
  };
}

const extra = Array.from({ length: 136 - published.universities.length }, (_, i) => unread(i));
const data: SiteData = { ...published, universities: [...published.universities, ...extra] };
const today = new Date('2026-11-25T12:00:00');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(path: string, params: Record<string, string> = {}, query = '') {
  const page = PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`page ${path} introuvable`);
  const Component = page.Component;
  return render(
    <ToolStateProvider data={data}>
      <Component data={data} today={today} params={params} query={new URLSearchParams(query)} />
    </ToolStateProvider>,
  );
}

describe('catalogue non encore lu (136 universités)', () => {
  it('les données de test ont 136 universités, dont des pays hors des quatre premiers', () => {
    expect(data.universities).toHaveLength(136);
    expect(new Set(data.universities.map((u) => u.id)).size).toBe(136);
  });

  it.each(PAGES.filter((p) => !p.path.includes(':')).map((p) => p.path))(
    '%s s’affiche sans erreur ni mot interdit',
    (path) => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { container } = show(path);
      expectNoForbiddenWords(container);
      expect(errors).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['sans coordonnées ni ville', extra[0]],
    ['avec coordonnées', extra[1]],
  ])('la fiche d’une université %s s’affiche sans lien vide ni erreur', (_, u) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show('/universites/:id', { id: u.id });
    expect(container).toHaveTextContent(u.name);
    for (const p of container.querySelectorAll('p')) expect(p.textContent ?? '').not.toMatch(/^\s*,/);
    for (const a of container.querySelectorAll('a')) expect(a.getAttribute('href')).not.toBe('');
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('les filtres de /universites acceptent un pays ajouté', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show('/universites', {}, 'pays=FR');
    expect(container).toHaveTextContent(extra.find((u) => u.countryCode === 'FR')!.name);
    expect(errors).not.toHaveBeenCalled();
  });
});
