import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SiteData } from '../../../shared/siteData';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { page } from './methode.page';
import { SECTION_ORDER } from './methode/sections';

const today = new Date('2026-11-10T12:00:00');
const show = (data: SiteData, query = '') =>
  render(<page.Component data={data} today={today} params={{}} query={new URLSearchParams(query)} />);

/** Données réellement publiées : la page doit tenir sur elles, pas seulement sur la fixture. */
const published: SiteData = {
  meta: JSON.parse(readFileSync('site/public/data/meta.json', 'utf8')),
  universities: JSON.parse(readFileSync('site/public/data/universities.json', 'utf8')),
  polyCourses: JSON.parse(readFileSync('site/public/data/poly-courses.json', 'utf8')),
  hostCourses: JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')),
  matches: JSON.parse(readFileSync('site/public/data/matches.json', 'utf8')),
  notions: JSON.parse(readFileSync('site/public/data/notions.json', 'utf8')),
};

afterEach(() => vi.restoreAllMocks());

describe('page Méthode', () => {
  it('est au menu, à /methode, et a besoin des données', () => {
    expect(page).toMatchObject({ path: '/methode', title: 'Méthode', nav: { label: 'Méthode' } });
    expect(page.needsData).not.toBe(false);
  });

  it.each([
    ['la fixture', fixtureData],
    ['les données publiées', published],
  ])('sur %s : un seul h1, toutes les sections du sommaire, sans mot interdit ni HTML invalide', (_, data) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show(data);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const s of SECTION_ORDER) {
      expect(screen.getByRole('heading', { level: 2, name: s.title })).toBeInTheDocument();
      expect(container.querySelector(`#${s.id}`)).not.toBeNull();
    }
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('les chiffres d’aujourd’hui viennent des données publiées', () => {
    show(published);
    const today = screen.getByRole('region', { name: 'Les correspondances aujourd’hui' });
    const levels = { elevee: 0, moyenne: 0, faible: 0 };
    for (const m of published.matches) levels[m.level]++;
    // toHaveTextContent ramène les espaces insécables à des espaces simples.
    const count = (n: number) => new Intl.NumberFormat('fr-CA').format(n).replace(/\s/g, ' ');
    for (const n of Object.values(levels)) expect(today).toHaveTextContent(count(n));
    expect(today).toHaveTextContent(`${count(published.matches.length)} ont un niveau`);
  });

  it('la phrase sur les ECTS ne compte que les universités dont le système de crédits est publié', () => {
    const { container } = show(published);
    const known = published.universities.filter((u) => u.creditSystem !== null).length;
    expect(known).toBeLessThan(published.universities.length);
    expect(container).toHaveTextContent(`des ${known} universités dont le système de crédits est publié`);
  });

  it('les limites disent que les niveaux ne sont vérifiés par aucun humain', () => {
    show(published);
    const limits = screen.getByRole('region', { name: 'Limites connues' });
    expect(limits).toHaveTextContent('ne sont vérifiés par aucun humain');
    expect(limits).toHaveTextContent('« à vérifier »');
  });
});
