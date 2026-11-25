import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { KNOWN_COUNTRY_CODES, countryName, countryShortName, inCountry } from './countries';

describe('countryName', () => {
  it('nomme les pays de la liste des échanges', () => {
    expect(countryName('CN')).toBe('Chine');
    expect(countryName('KR')).toBe('Corée du Sud');
    expect(countryName('US')).toBe('États-Unis');
  });

  it('prend le nom du navigateur pour un autre pays, sinon le code', () => {
    expect(countryName('EG')).toBe('Égypte');
    expect(countryName('XX')).toBe('XX');
  });
});

describe('countryShortName', () => {
  it('raccourcit la Corée du Sud et garde les autres noms', () => {
    expect(countryShortName('KR')).toBe('Corée');
    expect(countryShortName('TW')).toBe('Taïwan');
    expect(countryShortName('EG')).toBe('Égypte');
  });
});

describe('inCountry', () => {
  it('met la bonne préposition', () => {
    expect(inCountry('CN')).toBe('en Chine');
    expect(inCountry('JP')).toBe('au Japon');
    expect(inCountry('NL')).toBe('aux Pays-Bas');
    expect(inCountry('SG')).toBe('à Singapour');
  });

  it('met le nom entre parenthèses hors de la liste', () => {
    expect(inCountry('EG')).toBe('(Égypte)');
  });

  it('n’emploie aucun mot interdit', () => {
    const container = document.createElement('div');
    container.textContent = KNOWN_COUNTRY_CODES.map((c) => `${countryName(c)} ${inCountry(c)}`).join(' ');
    expect(() => expectNoForbiddenWords(container)).not.toThrow();
  });
});

describe('copie de la liste MoveOn', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../../../data/raw/moveon-tableau-de-bord');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : [];

  it.skipIf(files.length === 0)('chaque pays de la liste a un nom et une préposition écrits', () => {
    const codes = new Set<string>();
    for (const file of files) {
      for (const m of readFileSync(join(dir, file), 'utf8').matchAll(/"country":"([A-Z]{2})"/g)) codes.add(m[1]);
    }
    expect(codes.size).toBeGreaterThan(0);
    expect([...codes].filter((c) => !KNOWN_COUNTRY_CODES.includes(c))).toEqual([]);
  });
});
