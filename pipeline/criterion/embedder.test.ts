import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { completerCacheHorsLigne, embedderKey, type ModelConfig } from './embedder.js';

const base: ModelConfig = {
  slug: 'm',
  id: 'org/m',
  revision: 'abc',
  dtype: 'fp32',
  pooling: 'mean',
  prefixes: { notion: '', passage: '' },
  sizeMillions: 1,
};

describe('embedderKey', () => {
  it('commence par id@revision@dtype puis un court hash de 8 caractères', () => {
    expect(embedderKey(base)).toMatch(/^org\/m@abc@fp32@[0-9a-f]{8}$/);
  });
  it('change quand le pooling change', () => {
    expect(embedderKey({ ...base, pooling: 'cls' })).not.toBe(embedderKey(base));
  });
  it('change pour le vecteur de phrase calculé par le modèle', () => {
    expect(embedderKey({ ...base, pooling: 'sentence_embedding' })).not.toBe(embedderKey(base));
  });
  it('change quand un préfixe change', () => {
    expect(embedderKey({ ...base, prefixes: { notion: 'query: ', passage: '' } })).not.toBe(embedderKey(base));
  });
  it('est stable pour une même configuration', () => {
    expect(embedderKey({ ...base })).toBe(embedderKey(base));
  });
});

describe('completerCacheHorsLigne', () => {
  it('copie le fichier de la révision épinglée au nom cherché, sans rien écraser', () => {
    const cache = mkdtempSync(join(tmpdir(), 'polyechanges-modele-'));
    const dossier = join(cache, 'org/m');
    mkdirSync(join(dossier, 'abc'), { recursive: true });
    completerCacheHorsLigne(base, cache); // rien à copier : aucune erreur
    expect(existsSync(join(dossier, 'tokenizer_config.json'))).toBe(false);
    writeFileSync(join(dossier, 'abc', 'tokenizer_config.json'), '{"a":1}');
    completerCacheHorsLigne(base, cache);
    expect(readFileSync(join(dossier, 'tokenizer_config.json'), 'utf8')).toBe('{"a":1}');
    writeFileSync(join(dossier, 'abc', 'tokenizer_config.json'), '{"a":2}');
    completerCacheHorsLigne(base, cache);
    expect(readFileSync(join(dossier, 'tokenizer_config.json'), 'utf8')).toBe('{"a":1}');
  });
});
