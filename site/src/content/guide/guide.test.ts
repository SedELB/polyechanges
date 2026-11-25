import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDE_COPIES_DIR, GUIDE_PAGES, GUIDE_SECTIONS, guideProvenance, type GuidePageKey } from './guide';

const FORBIDDEN = /approuv|équivalent officiel|equivalent officiel/i;
const facts = GUIDE_SECTIONS.flatMap((s) => s.facts);
const keys = Object.keys(GUIDE_PAGES) as GuidePageKey[];
const copy = (key: GuidePageKey, ext: 'html' | 'txt') => join(GUIDE_COPIES_DIR, `${GUIDE_PAGES[key].slug}.${ext}`);
/** Espaces insécables (fines ou non) de la page ramenées à l'espace simple : l'extrait reste mot pour mot. */
const spaces = (s: string) => s.replace(/[  ]/g, ' ');
const haveCopies = keys.every((k) => existsSync(copy(k, 'html')) && existsSync(copy(k, 'txt')));

describe('contenu du Guide', () => {
  it('chaque fait a une ligne, un extrait et un texte sans mot interdit', () => {
    expect(facts.length).toBeGreaterThan(20);
    for (const f of facts) {
      expect(f.line).toBeGreaterThan(0);
      expect(f.quote.trim()).not.toBe('');
      expect(f.text).not.toMatch(FORBIDDEN);
      expect(f.quote).not.toMatch(FORBIDDEN);
      for (const c of f.context ?? []) expect(c.quote).not.toMatch(FORBIDDEN);
    }
  });

  it('les identifiants de section sont uniques', () => {
    const ids = GUIDE_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('la provenance pointe vers le site étudiant, avec empreinte et extrait', () => {
    const p = guideProvenance(facts[0]);
    expect(p.url).toMatch(/^https:\/\/etudiant\.polymtl\.ca\/echanges-internationaux\//);
    expect(p.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(p.quote).toBe(facts[0].quote);
  });

  // Les copies sont hors git : sans elles, le recoupement mot pour mot est sauté.
  it.skipIf(!haveCopies)('chaque extrait se retrouve à sa ligne dans la copie, dont l’empreinte correspond', () => {
    const lines = new Map<GuidePageKey, string[]>();
    for (const k of keys) {
      const sha = createHash('sha256').update(readFileSync(copy(k, 'html'))).digest('hex');
      expect(sha, GUIDE_PAGES[k].slug).toBe(GUIDE_PAGES[k].sha256);
      lines.set(k, spaces(readFileSync(copy(k, 'txt'), 'utf8')).split('\n'));
    }
    for (const f of facts) {
      const text = lines.get(f.page)!;
      for (const { line, quote } of [{ line: f.line, quote: f.quote }, ...(f.context ?? [])]) {
        expect(text[line - 1] ?? '', `${f.page}:${line}`).toContain(spaces(quote));
      }
    }
  });
});
