import { describe, expect, it } from 'vitest';
import lecteur, { type Groupe, lireDepartement } from './ntust-tw.js';

const groupe = (CourseNo: string, CourseName: string, reste: Partial<Groupe> = {}): Groupe => ({ CourseNo, CourseName, CreditPoint: '3', CourseTimes: '3', PracticalTimes: '0', Contents: null, ...reste });

describe('offre de Taiwan Tech', () => {
  it('donne les deux titres, le cycle et la langue d’un groupe', () => {
    const lus = lireDepartement(
      [groupe('PH1003302', '光學', { Contents: 'EMI課程／英語授課' }), groupe('PH5010701', '實習', { PracticalTimes: '480' })],
      [groupe('PH1003302', 'Optics'), groupe('PH5010701', 'Research Internship')],
      [groupe('PH1003302', '光學')],
      'Physics',
      '2026-3',
    );
    expect(lus[0]).toMatchObject({ id: 'PH1003', titre: 'Optics', titreOriginal: '光學', niveau: 'premier-cycle', credits: 3, heures: [3, 0], anglais: true });
    expect(lus[1]).toMatchObject({ niveau: 'cycles-superieurs', heures: [0, 0], anglais: false });
    expect(lus.map(lecteur.ouvert)).toEqual([true, false]);
  });

  it('refuse un code inconnu', () => {
    expect(() => lireDepartement([groupe('X1', 'Optics')], [], [], 'Physics', '2026-3')).toThrow('code inconnu');
  });
});
