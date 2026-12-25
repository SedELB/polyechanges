import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APRES_DEPOT, DEPOTS, GUIDE_CONTRATS, PIECES, prochainDepot, REGLES_CONTRAT, REMISE, TRIMESTRES } from './demarche.js';

/** Copies hors de git : ces tests ne tournent que sur l'ordinateur qui les a. */
const PAGE = 'data/raw/_recherche/etudiant-polymtl/3-preparer-la-demande-de-participation.txt';
const GUIDE = 'data/raw/_recherche/guide-contrats/guide.txt';
const copies = existsSync(PAGE) && existsSync(GUIDE);
/** Sans mise en page : espaces, traits d'union invisibles et tirets de fraction réduits. */
const aPlat = (t: string): string => t.replace(/[\u00ad\u200b]/g, '').replace(/\s+/g, ' ');

const faits = [...PIECES.flatMap((p) => p.faits), ...DEPOTS, ...Object.values(REMISE), ...Object.values(APRES_DEPOT), ...Object.values(REGLES_CONTRAT)];

describe('la démarche de Poly', () => {
  it.skipIf(!copies)('chaque extrait est écrit tel quel dans sa source', () => {
    const page = aPlat(readFileSync(PAGE, 'utf8'));
    const guide = aPlat(readFileSync(GUIDE, 'utf8'));
    const absents = faits.filter((f) => !(f.source.url === GUIDE_CONTRATS.url ? guide : page).includes(aPlat(f.extrait)));
    expect(absents.map((f) => f.extrait)).toEqual([]);
  });

  it.skipIf(!copies)('les dates limites du contrat sont celles du guide', () => {
    const guide = aPlat(readFileSync(GUIDE, 'utf8'));
    expect(guide).toMatch(/31 mai Automne suivant 31 octobre Hiver suivant/);
    expect(guide).toMatch(/1er novembre1 Automne en cours 1er mars1 Hiver en cours/);
    expect(TRIMESTRES.map((t) => [t.contratAvant.slice(5), t.modifierAvant.slice(5)])).toEqual([
      ['05-31', '11-01'],
      ['10-31', '03-01'],
    ]);
  });

  it('les dates disent la même chose que l’extrait', () => {
    for (const d of DEPOTS) {
      expect(d.extrait).toContain(d.libelle);
      expect(d.libelle).toContain(String(Number(d.au.slice(8))));
      expect(d.libelle).toMatch(new RegExp(`\\b${Number(d.du.slice(8))}\\b`));
      expect(d.libelle).toContain(d.au.slice(0, 4));
    }
  });

  it('donne la prochaine période de dépôt, et rien quand elles sont passées', () => {
    expect(prochainDepot('automne-2027', '2026-12-23')?.du).toBe('2027-01-04');
    expect(prochainDepot('automne-2027', '2027-01-18')?.du).toBe('2027-01-04');
    expect(prochainDepot('automne-2027', '2027-01-19')).toBeNull();
    expect(prochainDepot('hiver-2028', '2027-01-19')?.du).toBe('2027-04-30');
    expect(prochainDepot('hiver-2028', '2027-05-18')).toBeNull();
  });
});
