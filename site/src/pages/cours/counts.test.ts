import { describe, expect, it } from 'vitest';
import { buildIndex, searchCourses, type ExplorerQuery } from '../../logic/explorer/search';
import { fixtureData } from '../../test/fixtures';
import { filterCounts } from './counts';

const index = buildIndex(fixtureData);
const total = (query: ExplorerQuery) => searchCourses(index, query).total;

describe('filterCounts', () => {
  it('sans recherche : les cours de chaque pays, université, cycle, trimestre et contenu', () => {
    expect(filterCounts(index, {})).toEqual({
      countries: { CN: 0, JP: 1, KR: 0, TW: 7 },
      universities: { 'ncku-tw': 0, 'ntu-tw': 6, 'nycu-tw': 1, 'tohoku-jp': 1 },
      cycles: { tous: 8, undergrad: 7, grad: 1 },
      // CSIE3030 n’a pas de trimestre publié : il compte des deux côtés.
      terms: { tous: 8, fall: 7, spring: 2 },
      withDescription: 8,
      withMatches: 7,
    });
  });

  it('un pays de l’annuaire sans cours lu compte 0, pas undefined', () => {
    const withSweden = buildIndex({
      ...fixtureData,
      universities: [...fixtureData.universities, { ...fixtureData.universities[0], id: 'kth-se', countryCode: 'SE' }],
    });
    expect(filterCounts(withSweden, {}).countries.SE).toBe(0);
  });

  it('chaque compte est le total que donnerait ce choix, les autres filtres restant ceux de la recherche', () => {
    const query: ExplorerQuery = { text: 'software', countryCodes: ['TW'], cycle: 'grad', term: 'spring', withMatches: true };
    const counts = filterCounts(index, query);
    expect(counts.terms).toEqual({ tous: total({ ...query, term: 'tous' }), fall: total({ ...query, term: 'fall' }), spring: total(query) });
    expect(counts.cycles.grad).toBe(total(query));
    expect(counts.cycles.undergrad).toBe(total({ ...query, cycle: 'undergrad' }));
    expect(counts.cycles.tous).toBe(total({ ...query, cycle: 'tous' }));
    expect(counts.withDescription).toBe(total({ ...query, withDescription: true }));
    expect(counts.withMatches).toBe(total(query));
    expect(counts.countries.TW).toBe(total(query));
  });
});
