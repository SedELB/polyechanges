import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGE_LOG } from '../config.js';
import { coursPageLog, EXTRAIT_PAGE_LOG, extrairePageLog, vraiePageLog } from './fixtures/pageLog.js';
import { lirePageCours } from './pageCours.js';

describe('lirePageCours (cours des grilles, extraits de la page du programme LOG)', () => {
  const cours = coursPageLog();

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

const page = vraiePageLog();
describe.skipIf(page === null)('vraie page du programme LOG enregistrée (non versionnée)', () => {
  it('a 137 cours, sans LOG2995 ni STG01-LOG', () => {
    const cours = lirePageCours(page!, PAGE_LOG.url);
    expect(cours.size).toBe(137);
    expect(cours.has('LOG2995')).toBe(false);
    expect(cours.has('STG01-LOG')).toBe(false);
  });

  it('l’extrait versionné en est la copie', async () => {
    await expect(extrairePageLog(page!)).toMatchFileSnapshot(resolve(EXTRAIT_PAGE_LOG));
  });
});
