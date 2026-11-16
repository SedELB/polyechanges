import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MAIN_ID } from '../../shell/SiteShell';
import { expectNoForbiddenWords } from '../../test/forbiddenWords';
import {
  droppedText,
  IGNORED_TITLE,
  OPENED_TITLE,
  replacedText,
  RESTORE_LABEL,
  SharedLinkNotice,
  UNCHANGED_TEXT,
} from './SharedLinkNotice';
import type { SharedNotice } from './useSharedLink';

const opened: SharedNotice = {
  kind: 'ouverte',
  summary: 'Taïwan · départ en hiver · 2 cours de Poly · 1 université gardée',
  dropped: [],
  replaced: null,
  restored: false,
};

function renderNotice(notice: SharedNotice | null) {
  const onRestore = vi.fn();
  const onDismiss = vi.fn();
  const view = render(
    <main id={MAIN_ID} tabIndex={-1}>
      <SharedLinkNotice notice={notice} onRestore={onRestore} onDismiss={onDismiss} />
    </main>,
  );
  return { ...view, onRestore, onDismiss, box: view.container.querySelector<HTMLElement>('.outil-avis')! };
}

describe('SharedLinkNotice', () => {
  it('fermé : la zone annoncée est là, vide, sans bouton ni boîte', () => {
    const { box } = renderNotice(null);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(box).not.toHaveAttribute('data-open');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('sélection ouverte : titre et résumé dans la zone annoncée, boutons en dehors', () => {
    const { box } = renderNotice(opened);
    expect(box).toHaveAttribute('data-open');
    expect(box).toHaveAttribute('data-tone', 'info');
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(`${OPENED_TITLE}${opened.summary}`);
    // Nom accessible qui contient le libellé visible.
    expect(screen.getByRole('button', { name: 'Fermer l’avis' })).toHaveTextContent('Fermer');
    for (const button of screen.getAllByRole('button')) expect(status).not.toContainElement(button);
    expect(screen.queryByRole('button', { name: RESTORE_LABEL })).toBeNull();
    expectNoForbiddenWords(document.body);
  });

  it('valeurs laissées de côté : une phrase au singulier ou au pluriel', () => {
    expect(droppedText(['INF9999'])).toBe('Valeur du lien non reprise (inconnue, non admissible ou en trop) : INF9999.');
    expect(droppedText(['INF9999', 'mit-us'])).toBe('Valeurs du lien non reprises (inconnues, non admissibles ou en trop) : INF9999, mit-us.');
    renderNotice({ ...opened, dropped: ['INF9999', 'mit-us'] });
    expect(screen.getByRole('status')).toHaveTextContent(droppedText(['INF9999', 'mit-us']));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('universités remplacées : l’avis les nomme ; la reprise passe le focus à « Fermer »', () => {
    const replaced = { ids: ['tohoku-jp', 'snu-kr'], names: ['Tohoku University', 'Seoul National University'], manual: {} };
    expect(replacedText(replaced.names, false)).toBe(
      'Les universités gardées sont maintenant celles du lien. Les tiennes : Tohoku University et Seoul National University.',
    );
    expect(replacedText(['A', 'B', 'C'], true)).toBe('Tes universités gardées sont rétablies : A, B et C.');

    const { onRestore, rerender } = renderNotice({ ...opened, replaced });
    expect(screen.getByRole('status')).toHaveTextContent(replacedText(replaced.names, false));
    fireEvent.click(screen.getByRole('button', { name: RESTORE_LABEL }));
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Fermer l’avis' })).toHaveFocus();

    rerender(
      <main id={MAIN_ID} tabIndex={-1}>
        <SharedLinkNotice notice={{ ...opened, replaced, restored: true }} onRestore={onRestore} onDismiss={vi.fn()} />
      </main>,
    );
    expect(screen.getByRole('status')).toHaveTextContent(replacedText(replaced.names, true));
    expect(screen.queryByRole('button', { name: RESTORE_LABEL })).toBeNull();
  });

  it('lien non repris : ton de mise en garde, la sélection n’a pas changé', () => {
    const { box } = renderNotice({ kind: 'non-reprise', summary: null, dropped: ['ZZ'], replaced: null, restored: false });
    expect(box).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByRole('status')).toHaveTextContent(`${IGNORED_TITLE}${droppedText(['ZZ'])}${UNCHANGED_TEXT}`);
  });

  it('« Fermer » prévient la page et rend le focus au contenu', () => {
    const { onDismiss } = renderNotice(opened);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer l’avis' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
