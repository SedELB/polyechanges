import { describe, expect, it } from 'vitest';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { COUNTRY_LABEL, HOST_TERM_LABEL, LEVEL_LABEL, TEXT_USED_LABEL, WORKLOAD_LABEL, termsLabel } from './labels';

describe('termsLabel', () => {
  it('nomme les trimestres dans l’ordre de l’année', () => {
    expect(termsLabel(['fall'])).toBe('automne');
    expect(termsLabel(['spring'])).toBe('printemps');
    expect(termsLabel(['spring', 'fall'])).toBe('automne, printemps');
  });

  it('dit « non publié » sans trimestre', () => {
    expect(termsLabel([])).toBe('non publié');
  });
});

describe('libellés', () => {
  it('n’emploient aucun mot interdit', () => {
    const container = document.createElement('div');
    container.textContent = [COUNTRY_LABEL, HOST_TERM_LABEL, LEVEL_LABEL, TEXT_USED_LABEL, WORKLOAD_LABEL]
      .flatMap((labels) => Object.values(labels))
      .join(' ');
    expect(() => expectNoForbiddenWords(container)).not.toThrow();
  });
});
