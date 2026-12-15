import { describe, expect, it } from 'vitest';
import { PAGE_LOG } from '../config.js';
import { lireProgrammeActif } from './programmes.js';

const page = (h1: string) => `<html><body><h1>Programmes d'études</h1><h1>${h1}</h1></body></html>`;

describe('lireProgrammeActif', () => {
  it('lit le nom publié dans le titre « Baccalauréat en … » et cite la page du programme', () => {
    expect(lireProgrammeActif(page('Baccalauréat en Génie logiciel'), PAGE_LOG, 'LOG')).toEqual({
      code: 'LOG',
      nom: 'Génie logiciel',
      statut: 'actif',
      source: { url: 'https://www.polymtl.ca/programmes/programmes/bc-logiciel', consulteLe: '2026-11-26' },
    });
  });

  it('refuse une page sans titre de baccalauréat', () => {
    expect(() => lireProgrammeActif(page('Maîtrise en génie logiciel'), PAGE_LOG, 'LOG')).toThrow(/introuvable/);
  });
});
