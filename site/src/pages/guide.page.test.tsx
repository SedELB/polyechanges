import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GUIDE_SECTIONS } from '../content/guide/guide';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { page } from './guide.page';

const show = () =>
  render(<page.Component data={fixtureData} today={new Date('2026-11-25T12:00:00')} params={{}} query={new URLSearchParams()} />);

afterEach(() => vi.restoreAllMocks());

describe('page Guide', () => {
  it('est au menu, à /guide, et s’affiche sans les données', () => {
    expect(page).toMatchObject({ path: '/guide', nav: { label: 'Guide', order: 50 }, needsData: false });
  });

  it('un seul h1, une section par partie, une source par fait, sans mot interdit ni erreur', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = show();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const s of GUIDE_SECTIONS) {
      const region = screen.getByRole('region', { name: s.title });
      expect(region.querySelectorAll('li')).toHaveLength(s.facts.length);
      expect(region.querySelectorAll('.fact-source:not(.fact-source--missing)')).toHaveLength(s.facts.length);
    }
    expectNoForbiddenWords(container);
    expect(errors).not.toHaveBeenCalled();
  });

  it('les dates de dépôt 2027 sont affichées', () => {
    show();
    const cal = screen.getByRole('region', { name: 'Le calendrier' });
    expect(cal).toHaveTextContent('du 4 au 18 janvier 2027');
    expect(cal).toHaveTextContent('du 30 avril au 17 mai 2027');
  });

  it('le calendrier propose les périodes de dépôt en .ics', () => {
    show();
    expect(screen.getByRole('button', { name: /périodes de dépôt à mon agenda \(\.ics\), 2 dates sourcées/ })).toBeInTheDocument();
  });
});
