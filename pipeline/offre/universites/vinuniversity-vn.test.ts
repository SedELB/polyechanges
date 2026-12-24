import { describe, expect, it } from 'vitest';
import lecteur, { lireFeuille } from './vinuniversity-vn.js';

const feuille = (...rangees: string[][]): string[][] => [
  ['', 'COURSE LIST AND DETAILS'],
  ['', 'College of Arts and Science (CAS)'],
  ['', 'Semester: Spring 26'],
  ['No.', 'College', 'Course Code ', 'Course Title', 'Pre-requisite', 'Credit/Hour', 'Course description'],
  ...rangees,
];

describe('offre de VinUniversity', () => {
  it('lit les colonnes par leur titre et ignore une rangée sans titre', () => {
    const cours = lireFeuille('CAS', feuille(['1', 'CAS', 'HIST1010 ', ' World\n History', 'NA', '3', ''], ['2', 'CAS', 'HIST2020', '', '', '3', ''], ['3', 'CAS', 'HIST1020', 'Ideology (Theory) - Deliver in Vietnamese', '', '2', '']), '2026-1');
    expect(cours).toHaveLength(2);
    expect(cours[1]).toMatchObject({ titre: 'Ideology', anglais: false });
    expect(cours[0]).toMatchObject({ id: 'HIST1010', titre: 'World History', departement: 'College of Arts and Science', credits: 3, anglais: true, sessions: ['2026-1'] });
    expect(lecteur.ouvert(cours[0]!)).toBe(true);
  });

  it('refuse une feuille inconnue et ne propose pas le MBA', () => {
    expect(() => lireFeuille('XYZ', feuille(), '2026-1')).toThrow('feuille inconnue');
    const [mba] = lireFeuille('CBM_MBA', feuille(['1', 'CBM', 'MB12CM01', 'Strategy', '', '3', '']), '2026-3');
    expect(lecteur.ouvert(mba!)).toBe(false);
  });
});
