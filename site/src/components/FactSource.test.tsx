import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Provenance } from '../../../shared/types';
import { FactSource } from './FactSource';

const base: Provenance = {
  url: 'https://example.org/cal',
  retrievedAt: '2026-11-10',
  sha256: 'a'.repeat(64),
  locator: { page: 1, line: 12 },
  quote: '12-14 (Mon) Final exams end',
};

describe('FactSource', () => {
  it('affiche l’extrait de contexte sous l’extrait principal', () => {
    const p: Provenance = { ...base, context: [{ locator: { page: 1, line: 3 }, quote: '2026 Academic Calendar' }] };
    render(<FactSource label="fin des examens" provenance={p} />);
    expect(screen.getByText('« 12-14 (Mon) Final exams end »')).toBeInTheDocument();
    expect(screen.getByText('Contexte : « 2026 Academic Calendar » (ligne 3)')).toBeInTheDocument();
  });
  it('affiche une ligne par extrait de contexte', () => {
    const p: Provenance = {
      ...base,
      context: [
        { locator: { page: 1, line: 3 }, quote: '2026 Academic Calendar' },
        { locator: { page: 1, line: 8 }, quote: 'Month of December' },
      ],
    };
    render(<FactSource label="fin des examens" provenance={p} />);
    expect(screen.getByText('Contexte : « 2026 Academic Calendar » (ligne 3)')).toBeInTheDocument();
    expect(screen.getByText('Contexte : « Month of December » (ligne 8)')).toBeInTheDocument();
  });
  it('se place dans un paragraphe sans HTML invalide, et le bouton ouvre puis referme le panneau', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <p>
        Texte <FactSource label="restrictions" provenance={base} />
      </p>,
    );
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
    const button = screen.getByRole('button', { name: 'source' });
    const panel = document.getElementById(button.getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(panel).not.toBeVisible();
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toBeVisible();
    fireEvent.keyDown(panel, { key: 'Escape' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
  it('sans contexte, n’affiche aucune ligne de contexte', () => {
    render(<FactSource label="fin des examens" provenance={base} />);
    expect(screen.queryByText(/Contexte/)).toBeNull();
  });
});
