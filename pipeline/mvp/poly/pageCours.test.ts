import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGE_LOG } from '../config.js';
import { lirePageCours } from './pageCours.js';

describe('lirePageCours (vraie page du programme LOG enregistrée)', () => {
  const cours = lirePageCours(readFileSync(PAGE_LOG.fichier, 'utf8'), PAGE_LOG.url);

  it('lit les 137 cours de la page', () => {
    expect(cours.size).toBe(137);
  });

  it('lit titre, crédits, heures, PRE, CO, description et lien d’un cours', () => {
    const c = cours.get('LOG3900')!;
    expect(c).toMatchObject({
      titre: 'Projet d’évolution d’un logiciel'.replace(/’/g, "'"),
      credits: 4,
      heures: '1.5-6-4.5',
      prealables: 'LOG2995 ou LOG2990',
      corequis: 'LOG3000, LOG3005',
      lien: 'https://www.polymtl.ca/programmes/cours/projet-devolution-dun-logiciel',
    });
    expect(c.description).toMatch(/^Évolution et maintenance d'un système logiciel\./);
  });

  it('n’a ni le projet LOG2995 ni le stage STG01-LOG, absents de la page', () => {
    expect(cours.has('LOG2995')).toBe(false);
    expect(cours.has('STG01-LOG')).toBe(false);
  });
});
