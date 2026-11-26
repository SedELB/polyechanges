import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '../../../shared/types';
import type { SiteData } from '../../../shared/siteData';
import { PAGES } from '../registry';
import { ToolStateProvider } from '../toolState';
import { expectNoForbiddenWords } from '../test/forbiddenWords';

/**
 * État « catalogue non encore lu » : la fusion MoveOn (`npm run partners:moveon -- --write`, publiée par
 * `npm run export -- --universites`) a ajouté 121 universités sans cours (115 depuis la lecture de KTH, EPFL, Aalto, Chalmers, Lund et Uppsala), sans système de crédits, sans site ni
 * catalogue, dont 13 sans coordonnées. Chaque page doit tenir sur ces données publiées.
 */
const data: SiteData = {
  meta: JSON.parse(readFileSync('site/public/data/meta.json', 'utf8')),
  universities: JSON.parse(readFileSync('site/public/data/universities.json', 'utf8')),
  polyCourses: JSON.parse(readFileSync('site/public/data/poly-courses.json', 'utf8')),
  hostCourses: JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')),
  matches: JSON.parse(readFileSync('site/public/data/matches.json', 'utf8')),
  notions: JSON.parse(readFileSync('site/public/data/notions.json', 'utf8')),
};

const unread: University[] = data.universities.filter((u) => data.meta.unreadCatalogs.includes(u.id));
const withoutPlace = unread.find((u) => u.lat === null && !u.city)!;
const withPlace = unread.find((u) => u.lat !== null && u.city)!;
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
  it('les données publiées ont 136 universités, dont 115 au catalogue non lu', () => {
    expect(data.universities).toHaveLength(136);
    expect(new Set(data.universities.map((u) => u.id)).size).toBe(136);
    expect(unread).toHaveLength(115);
    expect(withoutPlace).toBeDefined();
    expect(withPlace).toBeDefined();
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
    ['sans coordonnées ni ville', withoutPlace],
    ['avec coordonnées', withPlace],
  ])('la fiche d’une université %s s’affiche sans lien vide ni erreur', (_, u) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show('/universites/:id', { id: u.id });
    expect(container).toHaveTextContent(u.name);
    for (const p of container.querySelectorAll('p')) expect(p.textContent ?? '').not.toMatch(/^\s*,/);
    for (const a of container.querySelectorAll('a')) expect(a.getAttribute('href')).not.toBe('');
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('la fiche d’une entente MoveOn renvoie à MoveOn pour les coordonnées de personnes', () => {
    const u = data.universities.find((x) => x.exchange !== undefined)!;
    const { container } = show('/universites/:id', { id: u.id });
    expect(container).toHaveTextContent('Les coordonnées de personnes publiées dans MoveOn ne sont pas reprises ici');
  });

  it('un commentaire de Poly qui emploie « approuvé » est cité entre guillemets, avec sa source', () => {
    for (const id of ['korea-kr', 'institut-national-des-sciences-appliquees-de-lyon-groupe-des-insa-fr']) {
      const u = data.universities.find((x) => x.id === id)!;
      expect(u.exchange?.comments).toMatch(/approuv/);
      const { container } = show('/universites/:id', { id });
      const cited = [...container.querySelectorAll('[data-cited-from]')].map((el) => el.textContent);
      // la valeur affichée et l'extrait du panneau « source » sont tous deux cités entre guillemets
      expect(cited).toContain(`« ${u.exchange!.comments} »`);
      expect(cited).toContain(`« ${u.provenance['exchange.comments']!.quote} »`);
      const value = [...container.querySelectorAll('[data-cited-from]')].find(
        (el) => el.textContent === `« ${u.exchange!.comments} »`,
      )!;
      expect(value.getAttribute('data-cited-from')).toBe(u.provenance['exchange.comments']!.url);
      expect(() => expectNoForbiddenWords(container)).not.toThrow();
      cleanup();
    }
  });

  it('les filtres de /universites acceptent un pays ajouté', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show('/universites', {}, 'pays=FR');
    expect(container).toHaveTextContent(unread.find((u) => u.countryCode === 'FR')!.name);
    expect(errors).not.toHaveBeenCalled();
  });
});
