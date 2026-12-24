import { describe, expect, it } from 'vitest';
import lecteur, { lireUnite, lireUnites } from './indian-institute-of-technology-delhi-iit-delhi-in.js';

const cours = (titre: string, charge: string): string => `<h4 class="ct">${titre}</h4><p class="csub">${charge}</p>`;

describe('offre d’IIT Delhi', () => {
  it('lit le cycle et la nature dans le code', () => {
    const lus = lireUnite(cours('PYL1010: Optics', '3 credits (3-1-0)') + cours('PYP2020: Optics Laboratory', '2 credits (0-0-4)') + cours('PYL7010: Lasers', '3 credits (3-0-0)') + cours('PYD4010: Project', '6 credits (0-0-12)'), 'Physics');
    expect(lus[0]).toMatchObject({ id: 'PYL1010', titre: 'Optics', niveau: 'premier-cycle', type: 'Lecture', credits: 3, heures: [3, 0], sessions: ['2025-2026'] });
    expect(lus.map(lecteur.ouvert)).toEqual([true, true, false, false]);
  });

  it('refuse une nature inconnue et une page sans unités', () => {
    expect(() => lireUnite(cours('PYZ1010: Optics', ''), 'Physics')).toThrow('cours illisible');
    expect(() => lireUnites('<p>Vide</p>')).toThrow('introuvable');
  });
});
