import { describe, expect, it } from 'vitest';
import type { ExchangeFacts, University } from '../../../../shared/types';
import { fixtureData } from '../../test/fixtures';
import {
  exchangeFiltersPhrase,
  hasPlacesLeft,
  latestApplications,
  matchesExchangeFilters,
  NO_EXCHANGE_FILTERS,
  readExchangeFilters,
  requiredGpa,
  writeExchangeFilters,
} from './exchangeFilters';

const base = fixtureData.universities[0]!;
const empty: ExchangeFacts = { places: null, applications: null, gpa: null, languages: null, programs: null };
const withFacts = (facts: Partial<ExchangeFacts>): University => ({ ...base, exchange: { ...empty, ...facts } });

describe('filtres de l’entente MoveOn', () => {
  it('places : publiées et pas « aucune place »', () => {
    expect(hasPlacesLeft(withFacts({ places: '5 places disponibles pour 2026-2027' }))).toBe(true);
    expect(hasPlacesLeft(withFacts({ places: 'non contingenté' }))).toBe(true);
    expect(hasPlacesLeft(withFacts({ places: 'Aucune place restante pour 2026-2027' }))).toBe(false);
    expect(hasPlacesLeft(withFacts({ places: null }))).toBe(false);
    expect(hasPlacesLeft(base)).toBe(false);
  });

  it('candidatures : celles de la dernière année publiée', () => {
    expect(latestApplications(withFacts({ applications: '0 candidature (2025-2026)' }))).toBe(0);
    expect(latestApplications(withFacts({ applications: '5 candidatures (2025-2026) ; 13 candidatures (2026-2027)' }))).toBe(13);
    expect(latestApplications(withFacts({ applications: '1' }))).toBe(1);
    expect(latestApplications(withFacts({ applications: 'n/a' }))).toBeNull();
    expect(latestApplications(withFacts({ applications: null }))).toBeNull();
  });

  it('moyenne : sur 4, écrite des façons publiées', () => {
    for (const [text, value] of [
      ['2.5/4', 2.5],
      ['2,5/4.0', 2.5],
      ['2.5 /4', 2.5],
      ['3/4', 3],
      ['2.75/4', 2.75],
      ['2.5', 2.5],
    ] as const)
      expect(requiredGpa(withFacts({ gpa: text }))).toBe(value);
    expect(requiredGpa(withFacts({ gpa: 'B+' }))).toBeNull();
    expect(requiredGpa(withFacts({ gpa: '85/100' }))).toBeNull();
    expect(requiredGpa(withFacts({ gpa: null }))).toBeNull();
  });

  it('un fait non publié ne passe aucun filtre actif', () => {
    const u = withFacts({ places: '3 places', applications: '1 candidature (2025-2026)', gpa: '2.5/4' });
    expect(matchesExchangeFilters(u, { ...NO_EXCHANGE_FILTERS, places: true, candidatures: true, moyenne: true })).toBe(true);
    expect(matchesExchangeFilters(u, { ...NO_EXCHANGE_FILTERS, logiciel: true })).toBe(false);
    expect(matchesExchangeFilters(withFacts({ gpa: '2.75/4' }), { ...NO_EXCHANGE_FILTERS, moyenne: true })).toBe(false);
    expect(matchesExchangeFilters(base, NO_EXCHANGE_FILTERS)).toBe(true);
  });

  it('se lisent et s’écrivent dans l’adresse, `programme=logiciel` compris', () => {
    const filters = { logiciel: true, places: true, candidatures: false, moyenne: true };
    const params = new URLSearchParams();
    writeExchangeFilters(params, filters);
    expect(params.toString()).toBe('programme=logiciel&places=oui&moyenne=2.5');
    expect(readExchangeFilters(params)).toEqual(filters);
    expect(exchangeFiltersPhrase(filters)).toBe('offrant le génie logiciel, avec des places restantes, demandant une moyenne de 2,5 au plus');
  });
});
