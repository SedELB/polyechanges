import { describe, expect, it } from 'vitest';
import { tokenize } from '../../logic/explorer/search';
import { CONTEXT_BEFORE, ELLIPSIS, excerptAround, FAR_MATCH } from './excerpt';

const filler = (words: number) => Array.from({ length: words }, (_, i) => `word${i}`).join(' ');

describe('excerptAround', () => {
  it('sans mot cherché, ou un mot trouvé tôt : la description entière', () => {
    const text = `Relational model, SQL. ${filler(40)}`;
    expect(excerptAround(text, [])).toEqual({ text, cut: false });
    expect(excerptAround(text, tokenize('sql'))).toEqual({ text, cut: false });
    expect(excerptAround(text, tokenize('absent'))).toEqual({ text, cut: false });
  });

  it('un mot trouvé loin du début : l’extrait part d’un début de mot, peu avant lui, précédé de « … »', () => {
    const text = `${filler(30)} Introduction to sockets and routing.`;
    const at = text.indexOf('sockets');
    expect(at).toBeGreaterThan(FAR_MATCH);
    const { text: excerpt, cut } = excerptAround(text, tokenize('SOCKETS'));
    expect(cut).toBe(true);
    expect(excerpt.startsWith(ELLIPSIS)).toBe(true);
    const kept = excerpt.slice(ELLIPSIS.length);
    expect(text.endsWith(kept)).toBe(true);
    // Début d’un mot : précédé d’une espace dans la description.
    expect(text[text.length - kept.length - 1]).toBe(' ');
    expect(kept.indexOf('sockets')).toBeLessThanOrEqual(CONTEXT_BEFORE);
    expect(kept.indexOf('sockets')).toBeGreaterThan(0);
  });

  it('le premier mot trouvé compte, quel que soit l’ordre des mots cherchés', () => {
    const text = `${filler(25)} alpha ${filler(5)} omega`;
    const { text: excerpt } = excerptAround(text, tokenize('omega alpha'));
    expect(excerpt).toContain('alpha');
  });

  it('sans espace avant le mot (chinois, japonais) : l’extrait commence au mot trouvé', () => {
    const text = `${'本課程將深入介紹作業系統之三大基本架構和技術'.repeat(5)}NachOS的方式`;
    const { text: excerpt, cut } = excerptAround(text, tokenize('nachos'));
    expect(cut).toBe(true);
    expect(excerpt).toBe(`${ELLIPSIS}NachOS的方式`);
  });
});
