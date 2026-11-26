import { describe, expect, it } from 'vitest';
import { fixtureData } from '../test/fixtures';
import { compareUniversities, NOT_PUBLISHED } from './compare';
import { buildContractDraft } from './contract';
import { rankUniversities } from './rank';

function items(ids: string[], data = fixtureData) {
  return ids.map((id) => {
    const university = data.universities.find((u) => u.id === id)!;
    const ranked = rankUniversities({ data, countryCode: university.countryCode, term: 'automne', selectedSigles: ['INF3710', 'LOG3430'] }).find(
      (r) => r.university.id === id,
    )!;
    const draft = buildContractDraft({ university, pairs: ranked.pairs, polyCourses: data.polyCourses, manual: [], meta: data.meta });
    return { ranked, draft };
  });
}

const values = (rows: ReturnType<typeof compareUniversities>, key: string) => rows.find((r) => r.key === key)!.cells.map((c) => c.value);

describe('compareUniversities', () => {
  it('une colonne par université : couverture, paires, niveaux et crédits', () => {
    const rows = compareUniversities(items(['ntu-tw', 'nycu-tw', 'tohoku-jp']), 'automne');
    expect(values(rows, 'pays')).toEqual(['Taïwan', 'Taïwan', 'Japon']);
    expect(values(rows, 'couverture')).toEqual(['2 sur 2', '1 sur 2', '0 sur 2']);
    expect(values(rows, 'paire-INF3710')).toEqual(['CSIE3010 · élevée', 'DB101 · élevée', 'aucun cours trouvé']);
    expect(values(rows, 'niveaux')[0]).toBe('1 élevée, 1 moyenne, 0 faible');
    expect(values(rows, 'credits')[2]).toBe('0 crédit');
  });

  it('les dates suivent le trimestre et gardent leur source', () => {
    const fall = compareUniversities(items(['ntu-tw', 'tohoku-jp']), 'automne');
    const debut = fall.find((r) => r.key === 'debut')!;
    expect(debut.label).toBe('Début du trimestre (automne)');
    expect(debut.cells[1]!.provenance?.quote).toBe('Fall term begins Oct 1');
    expect(compareUniversities(items(['ntu-tw', 'tohoku-jp']), 'hiver').find((r) => r.key === 'debut')!.label).toBe(
      'Début du trimestre (printemps)',
    );
  });

  it('un fait non publié reste « non publié », sans source', () => {
    const data = {
      ...fixtureData,
      universities: fixtureData.universities.map((u) =>
        u.id === 'ntu-tw' ? { ...u, exchange: { places: '5 places', applications: null, gpa: null, languages: 'Anglais', programs: null } } : u,
      ),
    };
    const rows = compareUniversities(items(['ntu-tw', 'tohoku-jp'], data), 'automne');
    expect(values(rows, 'places')).toEqual(['5 places', NOT_PUBLISHED]);
    expect(values(rows, 'candidatures')).toEqual([NOT_PUBLISHED, NOT_PUBLISHED]);
    expect(rows.find((r) => r.key === 'candidatures')!.cells.every((c) => c.provenance === undefined)).toBe(true);
  });

  it('un catalogue non public le dit au lieu d’une couverture nulle', () => {
    const rows = compareUniversities(items(['ntu-tw', 'ncku-tw']), 'automne');
    expect(values(rows, 'couverture')[1]).toBe('catalogue non public');
    expect(values(rows, 'paire-LOG3430')[1]).toBe('catalogue non public');
  });
});
