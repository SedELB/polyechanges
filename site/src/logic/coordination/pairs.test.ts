import { describe, expect, it } from 'vitest';
import { fixtureData } from '../../test/fixtures';
import { foldText, pairRows, sortRows, type PairFilters, type PairRow, type PairSortKey } from './pairs';

const ids = (rows: PairRow[]) => rows.map((r) => r.hostCourseId);
const filtered = (filters: PairFilters) => ids(pairRows(fixtureData, filters));
const rows = pairRows(fixtureData);
const row = (hostCourseId: number) => rows.find((r) => r.hostCourseId === hostCourseId)!;

describe('pairRows', () => {
  it('une ligne par correspondance : sigle, niveau, contenu couvert, puis université', () => {
    expect(ids(rows)).toEqual([6, 5, 1, 7, 4, 2, 3]);
  });

  it('met à plat le cours de Poly, l’université, le cours d’accueil et la correspondance', () => {
    expect(row(7)).toEqual({
      polySigle: 'INF3710',
      polyTitle: 'Fichiers et bases de données',
      polyCredits: 3,
      universityId: 'nycu-tw',
      universityName: 'National Yang Ming Chiao Tung University',
      countryCode: 'TW',
      hostCourseId: 7,
      hostCode: 'DB101',
      hostTitle: 'Database Management',
      hostCredits: 6,
      hostCycle: 'undergrad',
      hostTerms: ['fall'],
      termUnknown: false,
      level: 'elevee',
      contentScore: 0.75,
      workload: 'conforme',
      textUsed: 'description+plan',
      notionsFound: 3,
      notionsTotal: 4,
      sourceUrl: 'https://www.nycu.example/catalog/DB101',
      collectedAt: '2026-11-20',
    } satisfies PairRow);
  });

  it('signale un cours sans trimestre publié et des crédits absents', () => {
    expect(row(3)).toMatchObject({ hostCode: 'CSIE3030', hostTerms: [], termUnknown: true, hostCredits: null, workload: 'inconnue' });
  });

  it('copie les trimestres du cours d’accueil', () => {
    const fresh = pairRows(fixtureData);
    fresh[0]!.hostTerms.push('spring');
    expect(fixtureData.hostCourses.find((c) => c.id === fresh[0]!.hostCourseId)!.terms).toEqual(['fall']);
  });
});

describe('pairRows : filtres', () => {
  it('filtre par cours de Poly, université et pays ; une liste vide ne filtre pas', () => {
    expect(filtered({ sigles: ['LOG3430'] })).toEqual([2, 3]);
    expect(filtered({ sigles: [] })).toEqual(ids(rows));
    expect(filtered({ universityIds: ['nycu-tw'] })).toEqual([7]);
    expect(filtered({ countryCodes: ['JP'] })).toEqual([]);
    expect(filtered({ countryCodes: ['TW'] })).toEqual(ids(rows));
  });

  it('filtre par niveau et par charge', () => {
    expect(filtered({ levels: ['elevee'] })).toEqual([1, 7]);
    expect(filtered({ levels: ['moyenne', 'faible'] })).toEqual([6, 5, 4, 2, 3]);
    expect(filtered({ workloads: ['inconnue', 'trop_legere'] })).toEqual([5, 3]);
  });

  it('filtre par trimestre en gardant les cours sans trimestre publié', () => {
    expect(filtered({ term: 'automne' })).toEqual([6, 5, 1, 7, 2, 3]);
    expect(filtered({ term: 'hiver' })).toEqual([4, 3]);
    expect(filtered({ term: 'tous' })).toEqual(ids(rows));
    expect(pairRows(fixtureData, { term: 'hiver' }).map((r) => [r.hostCode, r.termUnknown])).toEqual([
      ['CSIE3040', false],
      ['CSIE3030', true],
    ]);
  });

  it('filtre par cycle', () => {
    expect(filtered({ cycle: 'grad' })).toEqual([2]);
    expect(filtered({ cycle: 'undergrad' })).toEqual([6, 5, 1, 7, 4, 3]);
  });

  it('combine les filtres', () => {
    expect(filtered({ term: 'automne', levels: ['moyenne', 'faible'], universityIds: ['ntu-tw'] })).toEqual([6, 5, 2, 3]);
    expect(filtered({ term: 'hiver', cycle: 'grad' })).toEqual([]);
  });
});

describe('pairRows : recherche', () => {
  it('cherche dans les titres sans tenir compte des accents ni de la casse', () => {
    expect(filtered({ query: 'données' })).toEqual([1, 7, 4]);
    expect(filtered({ query: 'DONNEES' })).toEqual([1, 7, 4]);
    expect(filtered({ query: 'reseaux' })).toEqual([6, 5]);
    expect(filtered({ query: 'network' })).toEqual([6, 5]);
  });

  it('cherche dans les codes des deux cours', () => {
    expect(filtered({ query: 'csie305' })).toEqual([5]);
    expect(filtered({ query: 'log3430' })).toEqual([2, 3]);
  });

  it('ignore les espaces autour ; une recherche vide garde tout', () => {
    expect(filtered({ query: '  TEST  ' })).toEqual([2, 3]);
    expect(filtered({ query: '   ' })).toEqual(ids(rows));
  });

  it('ne cherche pas dans le nom de l’université', () => {
    expect(filtered({ query: 'Yang Ming' })).toEqual([]);
  });
});

describe('foldText', () => {
  it('retire accents et casse', () => {
    expect(foldText('Énergie ÉLECTRIQUE')).toBe('energie electrique');
    expect(foldText('Énergie'.normalize('NFD'))).toBe('energie');
  });

  it('uniformise apostrophes, ligatures, pleine chasse et espaces', () => {
    expect(foldText('Noyau d’un système')).toBe("noyau d'un systeme");
    expect(foldText('Main-d’Œuvre, Cæsar')).toBe("main-d'oeuvre, caesar");
    expect(foldText('Probability Theory (Ⅰ)')).toBe('probability theory (i)');
    expect(foldText('ＣＳＩＥ３０１０')).toBe('csie3010');
    expect(foldText('  Machine   Learning ')).toBe('machine learning');
  });

  it('garde les syllabes coréennes', () => {
    expect(foldText('기계학습')).toBe('기계학습');
    expect(foldText('그래프 기계학습 및 마이닝').includes(foldText('기계학습'))).toBe(true);
  });
});

describe('sortRows', () => {
  it('ne modifie pas les lignes reçues', () => {
    const before = [...rows];
    sortRows(rows, 'hostCode', 'desc');
    expect(rows).toEqual(before);
  });

  it('niveau : élevée > moyenne > faible, tri stable dans les deux sens', () => {
    expect(ids(sortRows(rows, 'level', 'desc'))).toEqual([1, 7, 6, 4, 2, 5, 3]);
    expect(ids(sortRows(rows, 'level', 'asc'))).toEqual([5, 3, 6, 4, 2, 1, 7]);
  });

  it('nombres : contenu couvert', () => {
    expect(ids(sortRows(rows, 'contentScore', 'asc'))).toEqual([6, 5, 4, 2, 3, 7, 1]);
    expect(ids(sortRows(rows, 'contentScore', 'desc'))).toEqual([1, 7, 2, 3, 6, 5, 4]);
  });

  it('crédits d’accueil absents toujours en dernier', () => {
    expect(ids(sortRows(rows, 'hostCredits', 'asc'))).toEqual([6, 5, 1, 4, 2, 7, 3]);
    expect(ids(sortRows(rows, 'hostCredits', 'desc'))).toEqual([7, 6, 5, 1, 4, 2, 3]);
  });

  it('textes en ordre français, nombres dans les codes compris', () => {
    const titled = ['Zoologie', 'étude', 'Économie', 'Ecologie'].map((hostTitle) => ({ ...row(1), hostTitle }));
    expect(sortRows(titled, 'hostTitle', 'asc').map((r) => r.hostTitle)).toEqual(['Ecologie', 'Économie', 'étude', 'Zoologie']);
    const coded = ['CS10', 'CS9', 'CS100'].map((hostCode) => ({ ...row(1), hostCode }));
    expect(sortRows(coded, 'hostCode', 'asc').map((r) => r.hostCode)).toEqual(['CS9', 'CS10', 'CS100']);
    expect(ids(sortRows(rows, 'universityName', 'asc'))).toEqual([6, 5, 1, 4, 2, 3, 7]);
    expect(ids(sortRows(rows, 'polySigle', 'desc'))).toEqual([2, 3, 1, 7, 4, 6, 5]);
  });

  it('valeurs énumérées dans leur ordre', () => {
    // Charge : conforme > trop lourde > trop légère > inconnue.
    expect(ids(sortRows(rows, 'workload', 'desc'))).toEqual([6, 1, 7, 4, 2, 5, 3]);
    const loads = (['inconnue', 'trop_lourde', 'conforme', 'trop_legere'] as const).map((workload) => ({ ...row(1), workload }));
    expect(sortRows(loads, 'workload', 'desc').map((r) => r.workload)).toEqual(['conforme', 'trop_lourde', 'trop_legere', 'inconnue']);
    // Texte comparé : description et plan > description > titre.
    expect(ids(sortRows(rows, 'textUsed', 'desc'))).toEqual([7, 6, 5, 1, 4, 2, 3]);
    // Cycle : 1er cycle avant cycles supérieurs.
    expect(ids(sortRows(rows, 'hostCycle', 'asc'))).toEqual([6, 5, 1, 7, 4, 3, 2]);
    // Trimestres : non publié, automne, printemps, les deux.
    const both = { ...row(1), hostCourseId: 99, hostTerms: ['fall', 'spring'] as PairRow['hostTerms'] };
    expect(ids(sortRows([...rows, both], 'hostTerms', 'asc'))).toEqual([3, 6, 5, 1, 7, 2, 4, 99]);
    // Pays : CN, JP, KR, TW.
    const countries = (['TW', 'KR', 'CN', 'JP'] as const).map((countryCode) => ({ ...row(1), countryCode }));
    expect(sortRows(countries, 'countryCode', 'asc').map((r) => r.countryCode)).toEqual(['CN', 'JP', 'KR', 'TW']);
  });

  it('chaque colonne se trie dans les deux sens', () => {
    for (const key of Object.keys(row(1)) as PairSortKey[]) {
      for (const direction of ['asc', 'desc'] as const) {
        expect(ids(sortRows(rows, key, direction)).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      }
    }
  });
});
