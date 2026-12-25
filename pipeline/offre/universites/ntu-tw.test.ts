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

  it('ferme les unités et les programmes que la règle ferme, pas un programme qui mène à un diplôme', () => {
    const [base] = lirePage(`<table>${rangee('DEPARTMENT OF PHYSICS', 'Phys5010', 'Optics', '222 U0010')}</table>`, '2026-3').cours;
    const ouvert = (id: string, departement: string, titre = 'Robotics') => lecteur.ouvert({ ...base!, id, departement, titre });
    expect(ouvert('Phys5010', 'Department of Physics')).toBe(true);
    expect(ouvert('CIE3001', 'English-Taught Intelligent Engineering and Technology Undergraduate Program')).toBe(true);
    expect(ouvert('ChemE3001', 'Department of Chemical Engineering', 'Unit Operations Lab')).toBe(true);
    for (const [id, departement, titre] of [
      ['GenEdu5023', 'Common Courses'],
      ['Prog1001', 'Department of Physical Therapy'],
      ['MGT1001', 'College of Design and Innovation'],
      ['Forest3001', 'Biodiversity Prorgram'],
      ['FL3001', 'European Studies Program'],
      ['Chem1001', 'Common Courses', 'General Chemistry Lab'],
      ['LAW3001', 'Department of Law', 'Legal Practicum'],
    ] as const)
      expect(ouvert(id, departement, titre), id).toBe(false);
  });

  it('refuse un numéro sans cycle publié', () => {
    expect(() => cycleDe('Phys', '222 00010')).toThrow('numéro de cours inconnu');
  });
});
