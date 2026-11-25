import { describe, expect, it } from 'vitest';
import { buildIndex, searchCourses } from '../../logic/explorer/search';
import { fixtureData } from '../../test/fixtures';
import {
  activeFilterCount,
  canonicalText,
  hrefOf,
  INITIAL_STATE,
  normalizeState,
  parseState,
  serializeState,
  toExplorerQuery,
  withoutFilters,
  type ExplorerState,
} from './state';

const index = buildIndex(fixtureData);
const parse = (query: string) => parseState(new URLSearchParams(query), index);
const state = (patch: Partial<ExplorerState>): ExplorerState => ({ ...INITIAL_STATE, ...patch });

describe('canonicalText', () => {
  it('réduit les espaces et les retire aux bouts, sans toucher aux accents ni à la casse', () => {
    expect(canonicalText('  Réseaux \t  Informatiques\n')).toBe('Réseaux Informatiques');
    expect(canonicalText(' \n ')).toBe('');
  });
});

describe('parseState', () => {
  it('garde un pays hors des quatre s’il a une université dans les données, et ignore les autres', () => {
    const [first] = fixtureData.universities;
    const wider = buildIndex({ ...fixtureData, universities: [...fixtureData.universities, { ...first!, id: 'x-se', countryCode: 'SE' }] });
    expect(parseState(new URLSearchParams('pays=se,DE,TW'), wider).countryCodes).toEqual(['SE', 'TW']);
  });

  it('adresse sans paramètre : la recherche initiale', () => {
    expect(parse('')).toEqual(INITIAL_STATE);
  });

  it('lit chaque paramètre de l’adresse', () => {
    expect(parse('q=machine%20learning&pays=TW&universite=ntu-tw&cycle=premier&trimestre=automne&desc=1&corr=1')).toEqual({
      text: 'machine learning',
      countryCodes: ['TW'],
      universityId: 'ntu-tw',
      cycle: 'undergrad',
      term: 'fall',
      withDescription: true,
      withMatches: true,
    });
    expect(parse('cycle=superieurs&trimestre=printemps')).toMatchObject({ cycle: 'grad', term: 'spring' });
  });

  it('plusieurs pays, répétés ou séparés par des virgules, sans doublon ni casse, dans l’ordre des codes', () => {
    expect(parse('pays=TW&pays=jp').countryCodes).toEqual(['JP', 'TW']);
    expect(parse('pays=TW,JP,TW').countryCodes).toEqual(['JP', 'TW']);
  });

  it('accepte les codes des données, les accents et l’hiver de Poly (trimestre de printemps de l’université d’accueil)', () => {
    expect(parse('cycle=grad&trimestre=fall')).toMatchObject({ cycle: 'grad', term: 'fall' });
    expect(parse('cycle=Sup%C3%A9rieurs').cycle).toBe('grad');
    expect(parse('trimestre=hiver').term).toBe('spring');
    expect(parse('desc=oui&corr=true')).toMatchObject({ withDescription: true, withMatches: true });
  });

  it('ignore une valeur inconnue plutôt que de vider la liste', () => {
    expect(parse('pays=FR&universite=inconnue-xx&cycle=3e&trimestre=ete&desc=0&corr=non')).toEqual(INITIAL_STATE);
  });

  it('retire une université qui n’est pas d’un des pays cochés', () => {
    expect(parse('pays=JP&universite=ntu-tw')).toMatchObject({ countryCodes: ['JP'], universityId: null });
    expect(parse('pays=JP&pays=TW&universite=ntu-tw').universityId).toBe('ntu-tw');
    expect(parse('universite=ntu-tw').universityId).toBe('ntu-tw');
  });

  it('garde le texte tel que tapé, espaces superflus retirés', () => {
    expect(parse('q=%20%20D%C3%A0tabase%20%20SYSTEMS%20').text).toBe('Dàtabase SYSTEMS');
  });
});

describe('serializeState', () => {
  it('la recherche initiale ne met rien dans l’adresse', () => {
    expect(serializeState(INITIAL_STATE)).toBe('');
    expect(hrefOf(INITIAL_STATE)).toBe('/cours');
  });

  it('écrit les paramètres dans un ordre fixe, en français, sans les valeurs par défaut', () => {
    const full = state({
      text: ' machine  learning ',
      countryCodes: ['TW', 'JP'],
      universityId: 'ntu-tw',
      cycle: 'grad',
      term: 'spring',
      withDescription: true,
      withMatches: true,
    });
    expect(serializeState(full)).toBe('q=machine+learning&pays=JP&pays=TW&universite=ntu-tw&cycle=superieurs&trimestre=printemps&desc=1&corr=1');
    expect(hrefOf(state({ cycle: 'undergrad', term: 'fall' }))).toBe('/cours?cycle=premier&trimestre=automne');
  });

  it('aller-retour : l’adresse écrite redonne la même recherche', () => {
    const samples: ExplorerState[] = [
      INITIAL_STATE,
      state({ text: 'réseaux & sécurité ?', countryCodes: ['JP', 'TW'] }),
      state({ universityId: 'nycu-tw', cycle: 'undergrad', term: 'fall', withMatches: true }),
      state({ text: 'C++ "deep learning"', withDescription: true, cycle: 'grad', term: 'spring' }),
    ];
    for (const sample of samples) expect(parse(serializeState(sample))).toEqual(normalizeState(sample, index));
  });
});

describe('normalizeState', () => {
  it('pays connus, triés, sans doublon ; université connue', () => {
    const odd = state({ countryCodes: ['TW', 'JP', 'TW'], universityId: 'inconnue' });
    expect(normalizeState(odd, index)).toMatchObject({ countryCodes: ['JP', 'TW'], universityId: null });
  });
});

describe('filtres', () => {
  it('compte chaque pays coché et chaque autre filtre choisi, pas le texte', () => {
    expect(activeFilterCount(state({ text: 'data' }))).toBe(0);
    expect(
      activeFilterCount(state({ countryCodes: ['JP', 'TW'], universityId: 'ntu-tw', cycle: 'grad', term: 'fall', withDescription: true, withMatches: true })),
    ).toBe(7);
  });

  it('sans les filtres, la recherche garde son texte', () => {
    expect(withoutFilters(state({ text: 'data', countryCodes: ['JP'], cycle: 'grad', withMatches: true }))).toEqual(state({ text: 'data' }));
  });

  it('la recherche reçoit les mêmes critères que l’adresse', () => {
    const s = parse('q=relational&pays=TW&cycle=premier&trimestre=automne&corr=1');
    expect(toExplorerQuery(s)).toEqual({
      text: 'relational',
      countryCodes: ['TW'],
      universityIds: [],
      cycle: 'undergrad',
      term: 'fall',
      withDescription: false,
      withMatches: true,
    });
    expect(searchCourses(index, toExplorerQuery(s)).results.map((h) => h.course.code)).toEqual(['CSIE3010', 'DB101']);
    expect(toExplorerQuery(state({ universityId: 'ntu-tw' })).universityIds).toEqual(['ntu-tw']);
  });
});
