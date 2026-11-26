import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTRACT_GUIDE_COPY, NEVER_IN_CONTRACT_RULE, ORIENTATION_CODE_RULE } from './contractRules';

const rules = [ORIENTATION_CODE_RULE, NEVER_IN_CONTRACT_RULE];
const haveCopy = existsSync(CONTRACT_GUIDE_COPY.pdf) && existsSync(CONTRACT_GUIDE_COPY.text);

describe('règles du Guide pour les contrats d’études', () => {
  it('chaque règle a un texte, une page, une ligne et un extrait', () => {
    for (const r of rules) {
      expect(r.text).not.toMatch(/approuv|équivalent officiel/i);
      expect(r.provenance.locator.page).toBeGreaterThan(0);
      expect(r.provenance.locator.line).toBeGreaterThan(0);
      expect(r.provenance.quote.trim()).not.toBe('');
    }
  });

  // La copie est hors git : sans elle, le recoupement est sauté.
  it.skipIf(!haveCopy)('chaque extrait se retrouve à sa page et à sa ligne, et l’empreinte du PDF correspond', () => {
    expect(createHash('sha256').update(readFileSync(CONTRACT_GUIDE_COPY.pdf)).digest('hex')).toBe(
      ORIENTATION_CODE_RULE.provenance.sha256,
    );
    const pages = readFileSync(CONTRACT_GUIDE_COPY.text, 'utf8').split('\f').map((p) => p.split('\n'));
    for (const { provenance: p } of rules) {
      expect(pages[p.locator.page - 1]?.[p.locator.line - 1] ?? '').toContain(p.quote);
    }
  });
});
