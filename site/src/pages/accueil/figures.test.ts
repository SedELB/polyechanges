import { describe, expect, it } from 'vitest';
import type { MatchOut, SiteData } from '../../../../shared/siteData';
import { fixtureData } from '../../test/fixtures';
import { countryName } from '../../logic/countries';
import { destinations, formatCount, homeFigures, joinFr, notionCounts, strongestPair, universitiesLabel } from './figures';

const withMatches = (matches: MatchOut[], over: Partial<SiteData> = {}): SiteData => ({ ...fixtureData, matches, ...over });
const fixtureMatch = (sigle: string, hostCourseId: number): MatchOut =>
  fixtureData.matches.find((m) => m.polySigle === sigle && m.hostCourseId === hostCourseId)!;

describe('chiffres clés de l’accueil', () => {
  it('comptent les universités, les pays, les cours lus, les cours de Poly comparés et les correspondances', () => {
    expect(homeFigures(fixtureData)).toEqual({
      universities: 4,
      // NCKU n’a pas de catalogue public : son catalogue n’est pas lu.
      catalogsRead: 3,
      countries: ['JP', 'TW'],
      coursesRead: 8,
      // Le cours 6 est en langue inconnue.
      englishCourses: 7,
      // Comparés avec une grille de notions : INF3710, LOG3430 et INF3405 (INF2610 n’a pas de grille ici).
      polyCompared: 3,
      pairs: 7,
      pairsByLevel: { elevee: 2, moyenne: 3, faible: 2 },
    });
  });

  it('un catalogue non lu cette année ne compte pas comme lu', () => {
    const data = { ...fixtureData, meta: { ...fixtureData.meta, unreadCatalogs: ['tohoku-jp'] } };
    expect(homeFigures(data).catalogsRead).toBe(2);
  });

  it('une correspondance dont un cours manque aux données n’est pas comptée', () => {
    const orphan: MatchOut = { ...fixtureData.matches[0]!, hostCourseId: 999 };
    const unknownPoly: MatchOut = { ...fixtureData.matches[0]!, polySigle: 'XYZ1000' };
    const figures = homeFigures(withMatches([...fixtureData.matches, orphan, unknownPoly]));
    expect(figures.pairs).toBe(7);
    expect(figures.pairsByLevel).toEqual({ elevee: 2, moyenne: 3, faible: 2 });
  });

  it('les pays sont triés par leur nom en français', () => {
    const data = {
      ...fixtureData,
      universities: [
        { ...fixtureData.universities[0]!, id: 'a-kr', countryCode: 'KR' as const },
        { ...fixtureData.universities[0]!, id: 'b-cn', countryCode: 'CN' as const },
        ...fixtureData.universities,
      ],
    };
    expect(homeFigures(data).countries.map((c) => countryName(c))).toEqual(['Chine', 'Corée du Sud', 'Japon', 'Taïwan']);
  });
});

describe('correspondance la plus forte', () => {
  it('prend la paire de niveau élevée qui trouve la plus grande part des notions', () => {
    const pair = strongestPair(fixtureData)!;
    expect(pair.match).toBe(fixtureMatch('INF3710', 1));
    expect(pair.poly.sigle).toBe('INF3710');
    expect(pair.course).toMatchObject({ code: 'CSIE3010', title: 'Database Systems' });
    expect(pair.university.id).toBe('ntu-tw');
    expect(notionCounts(pair.match)).toEqual({ found: 4, total: 4 });
  });

  it('sans paire élevée, prend la meilleure disponible', () => {
    const pair = strongestPair(withMatches(fixtureData.matches.filter((m) => m.level !== 'elevee')))!;
    expect(pair.match).toBe(fixtureMatch('LOG3430', 2));
    expect(pair.match.level).toBe('moyenne');
    const onlyLow = strongestPair(withMatches(fixtureData.matches.filter((m) => m.level === 'faible')))!;
    expect(onlyLow.match.level).toBe('faible');
  });

  it('à niveau et part égaux : plus de notions trouvées, puis le sigle, puis le code du cours', () => {
    const base = fixtureMatch('INF3710', 1);
    const half = (sigle: string, hostCourseId: number, found: number): MatchOut => ({
      ...base,
      polySigle: sigle,
      hostCourseId,
      notionsFound: Array.from({ length: found }, (_, i) => `n${i}`),
      notionsMissing: Array.from({ length: found }, (_, i) => `m${i}`),
      contentScore: 0.5,
    });
    expect(strongestPair(withMatches([half('INF3405', 5, 1), half('LOG3430', 2, 2)]))!.match.polySigle).toBe('LOG3430');
    expect(strongestPair(withMatches([half('LOG3430', 2, 2), half('INF3405', 5, 2)]))!.match.polySigle).toBe('INF3405');
    expect(strongestPair(withMatches([half('INF3710', 4, 2), half('INF3710', 1, 2)]))!.course.code).toBe('CSIE3010');
  });

  it('ignore une paire dont un cours manque, et rend null sans aucune paire', () => {
    const orphan: MatchOut = { ...fixtureMatch('INF3710', 1), hostCourseId: 999, contentScore: 1 };
    expect(strongestPair(withMatches([orphan, fixtureMatch('LOG3430', 2)]))!.match).toBe(fixtureMatch('LOG3430', 2));
    expect(strongestPair(withMatches([]))).toBeNull();
    expect(strongestPair(withMatches([orphan]))).toBeNull();
  });
});

describe('destinations', () => {
  it('une entrée par pays, triée par nom, avec ses universités triées par nom', () => {
    expect(destinations(fixtureData).map((d) => [d.countryCode, d.universities.map((u) => u.id)])).toEqual([
      ['JP', ['tohoku-jp']],
      ['TW', ['ncku-tw', 'ntu-tw', 'nycu-tw']],
    ]);
  });
});

describe('mise en forme', () => {
  it('nombres avec l’espace des milliers, accords et listes en français', () => {
    expect(formatCount(15)).toBe('15');
    expect(formatCount(1112)).toMatch(/^1\s112$/);
    expect(universitiesLabel(1)).toBe('1 université');
    expect(universitiesLabel(4)).toBe('4 universités');
    expect(joinFr([])).toBe('');
    expect(joinFr(['Japon'])).toBe('Japon');
    expect(joinFr(['Japon', 'Taïwan'])).toBe('Japon et Taïwan');
    expect(joinFr(['Chine', 'Japon', 'Taïwan'])).toBe('Chine, Japon et Taïwan');
  });
});
