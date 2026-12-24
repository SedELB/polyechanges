import { describe, expect, it } from 'vitest';
import lecteur, { assembler, lireListe } from './postech-kr.js';

const page = (...lignes: string[][]) =>
  `<table class="table-coursemos"><tbody>${lignes.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const ligne = (code: string, titre: string, langue = 'EN', charge = '3-1-3') => [code, '01', `<a href="#">${titre}</a>`, 'Major elective', langue, '', '', charge, 'G', '', ''];

describe('POSTECH', () => {
  it('lit la liste, donne le cycle et le titre coréen, et sépare les sujets qui changent', () => {
    const semestre = (session: string, sujet: string) => ({
      session,
      departements: [{ nom: 'Dept. of Examples', lignes: lireListe(page(ligne('ABCD695', sujet), ligne('ABCD101', 'Examples'))) }],
      coreen: new Map([
        ['ABCD695/01', { titre: `특론: ${session}`, niveau: 'cycles-superieurs' as const }],
        ['ABCD101/01', { titre: '예시', niveau: 'premier-cycle' as const }],
      ]),
    });
    const cours = assembler([semestre('2026-3', 'ST: Apples'), semestre('2027-1', 'ST: Pears')]);
    expect(cours.map((c) => c.id)).toEqual(['ABCD695(01/2026-3)', 'ABCD101', 'ABCD695(01/2027-1)', 'ABCD101']);
    expect(cours[1]).toMatchObject({ titreOriginal: '예시', credits: 3, heures: [3, 1], anglais: true, niveau: 'premier-cycle' });
    expect(cours.every((c) => lecteur.ouvert(c))).toBe(true);
  });

  it('refuse une langue inconnue et ferme la recherche individuelle', () => {
    expect(() => lireListe(page(ligne('ABCD101', 'Examples', 'FR')))).toThrow('langue inconnue');
    const [c] = assembler([
      {
        session: '2026-3',
        departements: [{ nom: 'Dept. of Examples', lignes: lireListe(page(ligne('ABCD399', 'Research Participation A', 'KO', '0-3-1'))) }],
        coreen: new Map([['ABCD399/01', { titre: '연구참여A', niveau: 'premier-cycle' as const }]]),
      },
    ]);
    expect(lecteur.ouvert(c!)).toBe(false);
    expect(lecteur.ouvert({ ...c!, titre: 'Invented Synthesis' })).toBe(true);
    expect(lecteur.ouvert({ ...c!, titre: 'Long-Term Field Traning' })).toBe(false);
  });
});
