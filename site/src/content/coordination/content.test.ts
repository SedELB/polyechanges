import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SiteMeta } from '../../../../shared/siteData';
import type { University } from '../../../../shared/types';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { CRITERION_THRESHOLDS, thresholdsFor } from './criteres';
import { UNIVERSITY_SHORT_NAMES, shortName } from './universites';

const readJson = <T>(...parts: string[]): T => JSON.parse(readFileSync(path.resolve(...parts), 'utf8')) as T;

describe('noms courts des universités', () => {
  const universities = readJson<University[]>('site/public/data/universities.json');

  it('chaque université aux cours publiés a son nom court ; tous les noms courts sont distincts', () => {
    // Les universités au catalogue non lu (sans cours) n'ont pas de colonne dans la matrice : le nom complet suffit.
    const withCourses = new Set(
      readJson<{ universityId: string }[]>('site/public/data/host-courses.json').map((c) => c.universityId),
    );
    expect(universities.filter((u) => withCourses.has(u.id) && !(u.id in UNIVERSITY_SHORT_NAMES)).map((u) => u.id)).toEqual([]);
    const names = universities.map(shortName);
    expect(new Set(names).size).toBe(universities.length);
    // Pas de nom court pour une université qui n’est plus dans l’export.
    expect(Object.keys(UNIVERSITY_SHORT_NAMES).filter((id) => !universities.some((u) => u.id === id))).toEqual([]);
  });

  it('reprend le nom d’usage que l’université donne elle-même', () => {
    const ntust = universities.find((u) => u.id === 'ntust-tw')!;
    expect(ntust.name).toContain('(Taiwan Tech)');
    expect(shortName(ntust)).toBe('Taiwan Tech');
    const kaist = universities.find((u) => u.id === 'kaist-kr')!;
    expect(shortName(kaist)).toBe(kaist.name);
  });

  it('sans nom connu : le nom entre parenthèses, sinon le nom complet', () => {
    expect(shortName({ id: 'x-tw', name: 'National Example University (NEU)' })).toBe('NEU');
    expect(shortName({ id: 'y-jp', name: 'Example University' })).toBe('Example University');
  });

  it('n’emploie aucun mot interdit', () => {
    const container = document.createElement('div');
    container.textContent = Object.values(UNIVERSITY_SHORT_NAMES).join(' ');
    expect(() => expectNoForbiddenWords(container)).not.toThrow();
  });
});

describe('seuils du critère', () => {
  const versions = readdirSync(path.resolve('data/criterion'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^v\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();

  it('chaque version du dépôt est recopiée, et rien d’autre', () => {
    expect(versions.length).toBeGreaterThan(0);
    expect(Object.keys(CRITERION_THRESHOLDS).sort()).toEqual(versions);
  });

  it.each(versions)('%s : mêmes seuils que data/criterion/%s/criterion.json', (version) => {
    const file = readJson<{ version: string; bandHigh: number; bandLow: number; titleOnlyMaxLevel?: string }>(
      'data/criterion',
      version,
      'criterion.json',
    );
    expect(file.version).toBe(version);
    expect(CRITERION_THRESHOLDS[version]).toEqual({
      bandHigh: file.bandHigh,
      bandLow: file.bandLow,
      ...(file.titleOnlyMaxLevel === undefined ? {} : { titleOnlyMaxLevel: file.titleOnlyMaxLevel }),
    });
  });

  it('la version de l’export du site est connue, une version inconnue ne l’est pas', () => {
    const meta = readJson<SiteMeta>('site/public/data/meta.json');
    expect(thresholdsFor(meta.criterionVersion)).toEqual(CRITERION_THRESHOLDS[meta.criterionVersion]);
    expect(thresholdsFor('v99')).toBeNull();
    expect(thresholdsFor('toString')).toBeNull();
  });
});
