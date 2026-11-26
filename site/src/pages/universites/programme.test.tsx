import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '../../../../shared/types';
import type { SiteData } from '../../../../shared/siteData';
import { PAGES } from '../../registry';
import { ToolStateProvider } from '../../toolState';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { matchesExchangeFilters, NO_EXCHANGE_FILTERS } from '../../logic/universities/exchangeFilters';
import { offersSoftware } from './search';

/** Filtre « Génie logiciel offert » de /universites, sur les données publiées (liste MoveOn des programmes). */
const data: SiteData = {
  meta: JSON.parse(readFileSync('site/public/data/meta.json', 'utf8')),
  universities: JSON.parse(readFileSync('site/public/data/universities.json', 'utf8')),
  polyCourses: JSON.parse(readFileSync('site/public/data/poly-courses.json', 'utf8')),
  hostCourses: JSON.parse(readFileSync('site/public/data/host-courses.json', 'utf8')),
  matches: JSON.parse(readFileSync('site/public/data/matches.json', 'utf8')),
  notions: JSON.parse(readFileSync('site/public/data/notions.json', 'utf8')),
};

const base: University = data.universities[0]!;
const withPrograms = (programs: string | null): University => ({
  ...base,
  exchange: base.exchange ? { ...base.exchange, programs } : ({ programs } as University['exchange']),
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(query: string) {
  const page = PAGES.find((p) => p.path === '/universites')!;
  const Component = page.Component;
  return render(
    <ToolStateProvider data={data}>
      <Component data={data} today={new Date('2026-11-25T12:00:00')} params={{}} query={new URLSearchParams(query)} />
    </ToolStateProvider>,
  );
}

describe('offersSoftware', () => {
  it('reconnaît « Génie logiciel » dans la liste publiée, aux accents et à la casse près', () => {
    expect(offersSoftware(withPrograms('Génie civil || Génie logiciel'))).toBe(true);
    expect(offersSoftware(withPrograms('genie LOGICIEL'))).toBe(true);
  });

  it('ne devine rien : liste absente, autre programme ou libellé plus large donnent faux', () => {
    expect(offersSoftware(withPrograms(null))).toBe(false);
    expect(offersSoftware(withPrograms('Génie informatique || Génie électrique'))).toBe(false);
    expect(offersSoftware(withPrograms('Génie logiciel et réseaux'))).toBe(false);
  });

  it('49 universités publiées citent « Génie logiciel »', () => {
    expect(data.universities.filter(offersSoftware)).toHaveLength(49);
  });
});

describe('/universites?programme=logiciel', () => {
  it('sans filtre, le bouton n’est pas enfoncé et annonce 49 universités', () => {
    show('');
    const button = screen.getByRole('button', { name: /Génie logiciel offert/ });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveTextContent('49');
  });

  it('avec le filtre, seules les universités qui citent « Génie logiciel » sont montrées', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show('programme=logiciel');
    expect(screen.getByRole('button', { name: /Génie logiciel offert/ })).toHaveAttribute('aria-pressed', 'true');
    expect(container).toHaveTextContent('49 universités offrant le génie logiciel');
    const outside = data.universities.find((u) => !offersSoftware(u))!;
    const inside = data.universities.find(offersSoftware)!;
    expect(container).toHaveTextContent(inside.name);
    expect(container).not.toHaveTextContent(outside.name);
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('se combine au pays : le décompte nomme les deux filtres', () => {
    const country = data.universities.find(offersSoftware)!.countryCode;
    const n = data.universities.filter((u) => u.countryCode === country && offersSoftware(u)).length;
    const { container } = show(`programme=logiciel&pays=${country}`);
    expect(container.querySelector('.unis-results__count')!.textContent).toMatch(
      new RegExp(`^${n} universités? offrant le génie logiciel `),
    );
  });
});

describe('/universites, filtres de l’entente (places, candidatures, moyenne)', () => {
  it('se combinent par l’adresse, et le décompte nomme chaque filtre', () => {
    const filters = { ...NO_EXCHANGE_FILTERS, places: true, candidatures: true, moyenne: true };
    const expected = data.universities.filter((u) => matchesExchangeFilters(u, filters));
    const { container } = show('places=oui&candidatures=peu&moyenne=2.5');
    for (const name of [/Places restantes/, /2 candidatures au plus/, /Moyenne requise de 2,5 au plus/])
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    expect(container).toHaveTextContent(
      `${expected.length} universités avec des places restantes, avec 2 candidatures au plus, demandant une moyenne de 2,5 au plus`,
    );
    const outside = data.universities.find((u) => !matchesExchangeFilters(u, filters))!;
    expect(container).not.toHaveTextContent(outside.name);
    expectNoForbiddenWords(container);
  });
});
