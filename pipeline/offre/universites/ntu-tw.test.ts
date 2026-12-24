import { describe, expect, it } from 'vitest';
import lecteur, { cycleDe, lirePage } from './ntu-tw.js';

const rangee = (departement: string, code: string, titre: string, identite: string, remarques = ''): string =>
  `<tr>${['12345', departement, code, '01', titre, '', '3.0', identite, 'Half', 'Elective', 'x', '2', 'Fri3,4', '30', '', remarques, '', ''].map((c) => `<td>${c}</td>`).join('')}</tr>`;

describe('offre de National Taiwan University', () => {
  it('lit le cycle dans le numéro du cours et la langue dans les remarques', () => {
    const { total, cours } = lirePage(
      `<p>2 courses found in total</p><table>${rangee('DEPARTMENT OF DEPARTMENT OF PHYSICS', 'Phys5010', 'Optics', '222 U0010', 'The course is conducted in English。')}${rangee('INSTITUTE OF PHYSICS', 'Phys7010', 'Lasers', '222 M0010', 'uses English textbook')}</table>`,
      '2026-3',
    );
    expect(total).toBe(2);
    expect(cours[0]).toMatchObject({ id: 'Phys5010', titre: 'Optics', departement: 'Department of Physics', niveau: 'premier-cycle', deuxCycles: true, credits: 3, anglais: true });
    expect(cours[1]).toMatchObject({ niveau: 'cycles-superieurs', anglais: false });
    expect(cours.map(lecteur.ouvert)).toEqual([true, false]);
  });

  it('refuse un numéro sans cycle publié', () => {
    expect(() => cycleDe('Phys', '222 00010')).toThrow('numéro de cours inconnu');
  });
});
