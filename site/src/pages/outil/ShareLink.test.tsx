import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SharedSelection } from '../../logic/share/selection';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import { SHARE_COPIED, SHARE_FAILED, SHARE_FIELD_LABEL, SHARE_HINT, SHARE_LABEL, ShareLink } from './ShareLink';

const selection: SharedSelection = { countryCode: 'TW', term: 'automne', sigles: ['INF3710'], choices: [], step: 'resultats' };
const pageUrl = () => `${window.location.origin}${window.location.pathname}`;

function renderShare(sel: SharedSelection = selection, toolPath = '/outil') {
  return render(
    <div className="results__actions">
      <ShareLink selection={sel} toolPath={toolPath} />
    </div>,
  );
}

const button = () => screen.getByRole('button', { name: SHARE_LABEL });
const status = () => button().parentElement!.querySelector('[role="status"]')!;

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

describe('ShareLink', () => {
  it('un bouton, une zone annoncée vide et le rappel de ce que contient le lien', () => {
    renderShare();
    expect(button()).toHaveAccessibleDescription(SHARE_HINT);
    expect(status()).toBeEmptyDOMElement();
    expect(SHARE_HINT).toBe(
      'Le lien ne contient que le pays, le trimestre, les cours de Poly et les universités gardées : aucune donnée personnelle, ni les cours ajoutés à la main.',
    );
    expect(screen.getByText(SHARE_HINT)).toBeInTheDocument();
    expectNoForbiddenWords(document.body);
  });

  it('copie l’adresse de la page suivie de la route de l’outil et de la sélection, et l’annonce', async () => {
    renderShare({ ...selection, term: 'hiver', choices: ['ntu-tw'] }, '/outil');
    fireEvent.click(button());
    expect(await screen.findByText(SHARE_COPIED)).toBeInTheDocument();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${pageUrl()}#/outil?pays=TW&trimestre=hiver&cours=INF3710&choix=ntu-tw&etape=resultats`);
    expect(status()).toHaveTextContent(SHARE_COPIED);
    expect(status()).toHaveAttribute('data-state', 'ok');
  });

  it('suit le chemin de l’outil qu’on lui donne', async () => {
    renderShare(selection, '/equivalences');
    fireEvent.click(button());
    await screen.findByText(SHARE_COPIED);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${pageUrl()}#/equivalences?pays=TW&cours=INF3710&etape=resultats`);
  });

  it('le message de copie s’efface quand la sélection change', async () => {
    const { rerender } = renderShare();
    fireEvent.click(button());
    await screen.findByText(SHARE_COPIED);
    rerender(
      <div className="results__actions">
        <ShareLink selection={{ ...selection, term: 'hiver' }} toolPath="/outil" />
      </div>,
    );
    expect(status()).toBeEmptyDOMElement();
  });

  it('copie par un champ temporaire quand le presse-papiers est absent', async () => {
    Object.assign(navigator, { clipboard: undefined });
    document.execCommand = vi.fn().mockReturnValue(true);
    renderShare();
    fireEvent.click(button());
    expect(await screen.findByText(SHARE_COPIED)).toBeInTheDocument();
    expect(document.execCommand).toHaveBeenCalledWith('copy');
  });

  it('si la copie échoue, le dit et montre le lien dans un champ à copier à la main', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('refus')) } });
    document.execCommand = vi.fn().mockReturnValue(false);
    renderShare();
    fireEvent.click(button());
    expect(await screen.findByText(SHARE_FAILED)).toBeInTheDocument();
    expect(status()).toHaveAttribute('data-state', 'echec');
    const field = screen.getByRole('textbox', { name: SHARE_FIELD_LABEL });
    expect(field).toHaveAttribute('readonly');
    expect(field).toHaveValue(`${pageUrl()}#/outil?pays=TW&cours=INF3710&etape=resultats`);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('rien pour une sélection vide', () => {
    const { container } = renderShare({ countryCode: null, term: 'automne', sigles: [], choices: [], step: 'resultats' });
    expect(container.firstElementChild).toBeEmptyDOMElement();
  });
});
