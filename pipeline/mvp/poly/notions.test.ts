import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Grille } from '../../../shared/mvp/index.js';
import { loadCriterion } from '../../criterion/loadCriterion.js';
import { CRITERE, NOTIONS_AJOUTEES, PAGE_LOG } from '../config.js';
import { coursDesGrilles, lireNotionsAjoutees, preuveNotions } from './notions.js';
import { lirePageCours } from './pageCours.js';

const ajoutees = lireNotionsAjoutees(NOTIONS_AJOUTEES);
const page = lirePageCours(readFileSync(PAGE_LOG.fichier, 'utf8'), PAGE_LOG.url);
const v1 = loadCriterion(CRITERE).notions;

describe('notions ajoutées (méthode M)', () => {
  it('cite la description officielle de chaque cours, telle que publiée sur la page enregistrée', () => {
    expect(ajoutees.source).toEqual({ url: PAGE_LOG.url, consulteLe: PAGE_LOG.consulteLe, sha256: PAGE_LOG.sha256 });
    for (const [sigle, c] of Object.entries(ajoutees.cours)) expect(c.description, sigle).toBe(page.get(sigle)?.description);
  });

  it('donne 8 à 12 notions aux 17 cours de grille absents du critère v1, sans toucher au v1', () => {
    expect(Object.keys(ajoutees.cours)).toHaveLength(17);
    for (const [sigle, c] of Object.entries(ajoutees.cours)) {
      expect(v1[sigle], sigle).toBeUndefined();
      expect(c.notions.length, sigle).toBeGreaterThanOrEqual(8);
      expect(c.notions.length, sigle).toBeLessThanOrEqual(12);
    }
  });
});

describe('cours des grilles comparés', () => {
  const grille = (sigles: string[]): Grille => ({
    programme: 'LOG',
    cohorte: 'A2026-H2027',
    concentration: 'classique',
    pdf: { url: 'https://x.test/g.pdf', consulteLe: '2026-12-14' },
    cours: sigles.map((sigle) => ({ sigle }) as Grille['cours'][number]),
    sectionsVides: [],
  });

  it('prend les notions du v1, sinon les notions ajoutées ; sans notions ni description, le cours n’est pas comparé', () => {
    const { poly, sansNotions } = coursDesGrilles([grille(['LOG3420', 'INF1007']), grille(['INF1007', 'STG01-LOG', 'LOG3005A'])], v1, ajoutees, page);
    expect(poly.map((p) => p.sigle)).toEqual(['INF1007', 'LOG3420']);
    expect(poly[1].notions).toBe(v1['LOG3420']);
    expect(poly[0].charge).toEqual({ credits: 4, heures: '4-4-4' });
    expect(sansNotions).toEqual(['LOG3005A', 'STG01-LOG']);
    const preuve = preuveNotions(sansNotions, page, PAGE_LOG);
    expect(preuve).toMatch(/\| LOG3005A \| oui, description vide/);
    expect(preuve).toMatch(/\| STG01-LOG \| non/);
  });
});
