import { describe, expect, it } from 'vitest';
import type { HostCourseOut, SiteData } from '../../../../shared/siteData';
import type { University } from '../../../../shared/types';
import { fixtureData } from '../../test/fixtures';
import {
  catalogStatus,
  comparableCourses,
  compareUniversities,
  countryRank,
  keepsCycle,
  keepsTerm,
  selectMatches,
} from './selection';

const course = (over: Partial<HostCourseOut>): HostCourseOut => ({ ...fixtureData.hostCourses[0]!, ...over });
const university = (id: string): University => fixtureData.universities.find((u) => u.id === id)!;

describe('keepsTerm', () => {
  it('garde un cours offert au trimestre d’accueil correspondant', () => {
    const fall = course({ terms: ['fall'] });
    expect([keepsTerm(fall, 'automne'), keepsTerm(fall, 'hiver')]).toEqual([true, false]);
    const spring = course({ terms: ['spring'] });
    expect([keepsTerm(spring, 'automne'), keepsTerm(spring, 'hiver')]).toEqual([false, true]);
    const both = course({ terms: ['fall', 'spring'] });
    expect([keepsTerm(both, 'automne'), keepsTerm(both, 'hiver')]).toEqual([true, true]);
  });

  it('garde un cours sans trimestre publié pour chaque trimestre', () => {
    const unknown = course({ terms: [] });
    expect([keepsTerm(unknown, 'automne'), keepsTerm(unknown, 'hiver'), keepsTerm(unknown, 'tous')]).toEqual([true, true, true]);
  });

  it('`tous` garde chaque cours', () => {
    expect(keepsTerm(course({ terms: ['spring'] }), 'tous')).toBe(true);
  });
});

describe('keepsCycle', () => {
  it('filtre sur le cycle du cours d’accueil', () => {
    const grad = course({ level: 'grad' });
    expect([keepsCycle(grad, 'tous'), keepsCycle(grad, 'grad'), keepsCycle(grad, 'undergrad')]).toEqual([true, true, false]);
  });
});

describe('catalogStatus', () => {
  it('distingue catalogue non public, non lu et lu', () => {
    expect(catalogStatus(university('ncku-tw'), ['ncku-tw'])).toBe('catalogue_non_public');
    expect(catalogStatus(university('ntu-tw'), ['ntu-tw'])).toBe('catalogue_non_lu');
    expect(catalogStatus(university('ntu-tw'), [])).toBe('ok');
  });
});

describe('compareUniversities', () => {
  it('range par pays CN, JP, KR, TW, puis par nom', () => {
    const korea = { ...university('tohoku-jp'), id: 'k', name: 'A Korean University', countryCode: 'KR' as const };
    const china = { ...university('tohoku-jp'), id: 'c', name: 'Zhejiang University', countryCode: 'CN' as const };
    const sorted = [...fixtureData.universities, korea, china].sort(compareUniversities);
    expect(sorted.map((u) => u.id)).toEqual(['c', 'tohoku-jp', 'k', 'ncku-tw', 'ntu-tw', 'nycu-tw']);
  });

  it('compare les noms en ordre français', () => {
    const named = (name: string): University => ({ ...university('ntu-tw'), name });
    const sorted = ['Zeta University', 'Ecole B', 'École A'].map(named).sort(compareUniversities);
    expect(sorted.map((u) => u.name)).toEqual(['École A', 'Ecole B', 'Zeta University']);
  });

  it('range les autres pays après TW, par nom français, chacun d’un seul tenant', () => {
    const at = (id: string, name: string, countryCode: string): University => ({ ...university('ntu-tw'), id, name, countryCode });
    const sorted = [
      at('fr2', 'B', 'FR'),
      at('de', 'A', 'DE'),
      at('fr1', 'A', 'FR'),
      at('za', 'A', 'ZA'),
      at('tw', 'Z', 'TW'),
    ].sort(compareUniversities);
    // Afrique du Sud, Allemagne, France : ordre des noms français, pas des codes.
    expect(sorted.map((u) => u.id)).toEqual(['tw', 'za', 'de', 'fr1', 'fr2']);
  });

  it('suit l’ordre des pays', () => {
    expect((['TW', 'KR', 'JP', 'CN'] as const).map(countryRank)).toEqual([3, 2, 1, 0]);
  });
});

describe('comparableCourses', () => {
  it('garde les cours comparés qui ont une grille de notions, triés par sigle', () => {
    // INF2610 est comparé mais sans grille ; SSH3501 et LOG3900 ne sont pas comparés.
    expect(comparableCourses(fixtureData).map((c) => c.sigle)).toEqual(['INF3405', 'INF3710', 'LOG3430']);
  });

  it('écarte un cours dont la grille est vide', () => {
    const data: SiteData = { ...fixtureData, notions: { ...fixtureData.notions, INF3405: [] } };
    expect(comparableCourses(data).map((c) => c.sigle)).toEqual(['INF3710', 'LOG3430']);
  });
});

describe('selectMatches', () => {
  it('garde toutes les correspondances sans filtre, dans l’ordre des données', () => {
    const selected = selectMatches(fixtureData, { term: 'tous', cycle: 'tous' });
    expect(selected.map((s) => s.candidate.match)).toEqual(fixtureData.matches);
    expect(selected.filter((s) => s.candidate.termUnknown).map((s) => s.candidate.course.code)).toEqual(['CSIE3030']);
    const first = selected[0]!;
    expect([first.poly.sigle, first.university.id, first.candidate.course.id]).toEqual(['INF3710', 'ntu-tw', 1]);
  });

  it('applique le trimestre et le cycle', () => {
    const ids = (term: 'automne' | 'hiver' | 'tous', cycle: 'tous' | 'undergrad' | 'grad') =>
      selectMatches(fixtureData, { term, cycle }).map((s) => s.candidate.course.id);
    expect(ids('automne', 'tous')).toEqual([1, 2, 7, 3, 5, 6]);
    expect(ids('hiver', 'tous')).toEqual([4, 3]);
    expect(ids('tous', 'grad')).toEqual([2]);
    expect(ids('hiver', 'undergrad')).toEqual([4, 3]);
  });

  it('ignore une correspondance dont un cours ou l’université manque', () => {
    const ghost = course({ id: 50, universityId: 'inconnue-tw', code: 'GHOST' });
    const base = fixtureData.matches[0]!;
    const data: SiteData = {
      ...fixtureData,
      hostCourses: [...fixtureData.hostCourses, ghost],
      matches: [
        ...fixtureData.matches,
        { ...base, hostCourseId: 999 },
        { ...base, hostCourseId: ghost.id },
        { ...base, polySigle: 'INF2610' },
        { ...base, polySigle: 'LOG3900' },
        { ...base, polySigle: 'XXX0000' },
      ],
    };
    expect(selectMatches(data, { term: 'tous', cycle: 'tous' })).toHaveLength(fixtureData.matches.length);
  });
});
