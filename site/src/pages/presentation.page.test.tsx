import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SiteData } from '../../../shared/siteData';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { CITED_QUOTES, citedFact, page } from './presentation.page';

const show = (data: SiteData) =>
  render(<page.Component data={data} today={new Date('2026-11-25T12:00:00')} params={{}} query={new URLSearchParams()} />);

const published: SiteData = {
  meta: JSON.parse(readFileSync('site/public/data/meta.json', 'utf8')),
  universities: JSON.parse(readFileSync('site/public/data/universities.json', 'utf8')),
  polyCourses: JSON.parse(readFileSync('site/public/data/poly-courses.json', 'utf8')),
  hostCourses: JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')),
  matches: JSON.parse(readFileSync('site/public/data/matches.json', 'utf8')),
  notions: JSON.parse(readFileSync('site/public/data/notions.json', 'utf8')),
};

afterEach(() => vi.restoreAllMocks());

describe('page Présentation', () => {
  it('est à /presentation, hors du menu', () => {
    expect(page).toMatchObject({ path: '/presentation', title: 'Présentation' });
    expect(page.nav).toBeUndefined();
  });

  it('chaque fait cité existe dans le Guide', () => {
    for (const q of CITED_QUOTES) expect(citedFact(q), q).toBeDefined();
  });

  it.each([
    ['la fixture', fixtureData],
    ['les données publiées', published],
  ])('sur %s : un seul h1, les cinq parties et le contact, sources présentes, sans mot interdit', (_, data) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show(data);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const title of ['Le problème', 'Ce que fait le site', 'Fiabilité', 'En chiffres', 'Feuille de route', 'Contact']) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
    const problem = screen.getByRole('region', { name: 'Le problème' });
    expect(problem.querySelectorAll('.fact-source:not(.fact-source--missing)')).toHaveLength(CITED_QUOTES.length);
    const contact = screen.getByRole('region', { name: 'Contact' });
    expect(contact).not.toHaveTextContent('À compléter');
    expect(contact).not.toHaveTextContent('@');
    expect(within(contact).getByRole('link', { name: /github\.com\/SedELB\/polyechanges/ })).toHaveAttribute(
      'href',
      'https://github.com/SedELB/polyechanges',
    );
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('les chiffres viennent des données publiées', () => {
    show(published);
    const figures = screen.getByRole('region', { name: 'En chiffres' });
    expect(figures).toHaveTextContent(new Intl.NumberFormat('fr-CA').format(published.matches.length).replace(/\s/g, ' ')); // toHaveTextContent ramène les espaces insécables à des espaces simples
    // Partenaires et catalogues lus sont distincts : 136 universités, mais seulement celles aux cours publiés sont « lues ».
    const read = new Set(published.hostCourses.map((h) => h.universityId)).size;
    expect(read).toBeLessThan(published.universities.length);
    expect(figures).toHaveTextContent(`${published.universities.length}universités partenaires`);
    expect(figures).toHaveTextContent(`${read}catalogues lus`);
    expect(figures).not.toHaveTextContent('universités lues');
    expect(screen.getByRole('link', { name: 'Méthode' })).toBeInTheDocument();
  });
});
