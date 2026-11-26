import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { University } from '../../shared/types.js';

/**
 * Rien de nominatif n'est repris de MoveOn (décision du 26 nov. 2026) : ni le champ « Contact » des fiches, ni les
 * champs qui contiennent une adresse courriel. Vérifié sur le registre et sur les données publiées du site.
 * Depuis la décision du 26 nov. 2026 (~18 h UTC), aucun `exchangeContact` n'est publié non plus : aucune donnée des
 * universités (valeurs, extraits, adresses) ne contient « @ » ni « mailto: ».
 */
const FILES = ['data/universities.json', 'site/public/data/universities.json'];

/** Valeurs et extraits des faits MoveOn (`exchange.*`) qui contiennent « @ », sous la forme « identifiant.champ ». */
function emailsInMoveOnFacts(universities: University[]): string[] {
  return universities.flatMap((u) => {
    const values = Object.entries(u.exchange ?? {})
      .filter(([, v]) => typeof v === 'string' && v.includes('@'))
      .map(([k]) => `${u.id}.${k}`);
    const quotes = Object.entries(u.provenance)
      .filter(([fact, p]) => fact.startsWith('exchange.') && p?.quote.includes('@'))
      .map(([fact]) => `${u.id}.${fact} (extrait)`);
    return [...values, ...quotes];
  });
}

describe('données personnelles MoveOn', () => {
  for (const file of FILES) {
    it(`aucune adresse courriel dans les faits MoveOn de ${file}`, () => {
      const universities: University[] = JSON.parse(readFileSync(file, 'utf8'));
      expect(emailsInMoveOnFacts(universities)).toEqual([]);
    });

    it(`aucun champ « contact » dans les faits MoveOn de ${file}`, () => {
      const universities: University[] = JSON.parse(readFileSync(file, 'utf8'));
      expect(universities.filter((u) => u.exchange !== undefined && 'contact' in u.exchange).map((u) => u.id)).toEqual([]);
    });
  }

  for (const file of FILES) {
    it(`ni « @ » ni « mailto: » dans ${file}`, () => {
      const text = readFileSync(file, 'utf8');
      const hits = text.split('\n').filter((line) => line.includes('@') || line.includes('mailto:'));
      expect(hits).toEqual([]);
    });

    it(`aucun contact des échanges dans ${file}`, () => {
      const universities: University[] = JSON.parse(readFileSync(file, 'utf8'));
      expect(universities.filter((u) => u.exchangeContact !== null || 'exchangeContact' in u.provenance).map((u) => u.id)).toEqual([]);
    });
  }

  it('repère une adresse dans une valeur ou un extrait', () => {
    const u = {
      id: 'x',
      exchange: { comments: 'a@b.c' },
      provenance: { 'exchange.housing': { quote: 'écrire à a@b.c' } },
    } as unknown as University;
    expect(emailsInMoveOnFacts([u])).toEqual(['x.comments', 'x.exchange.housing (extrait)']);
  });
});
