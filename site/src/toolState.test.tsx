import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY } from './logic/choices';
import type { SharedSelection } from './logic/share/selection';
import { fixtureData } from './test/fixtures';
import { MAX_CHOICES_MESSAGE, ToolStateProvider, useToolState, type ToolState } from './toolState';

const sel = (over: Partial<SharedSelection> = {}): SharedSelection => ({
  countryCode: 'TW',
  term: 'hiver',
  sigles: ['INF3710'],
  choices: [],
  step: 'resultats',
  ...over,
});

/** Rend le fournisseur et donne accès à l’état courant de l’outil. */
function renderTool(stored: string[] = []) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  const tool: { current: ToolState | null } = { current: null };
  function Probe() {
    tool.current = useToolState();
    return null;
  }
  render(
    <ToolStateProvider data={fixtureData}>
      <Probe />
    </ToolStateProvider>,
  );
  return () => tool.current!;
}

const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as string[];

beforeEach(() => localStorage.clear());

describe('openSelection', () => {
  it('applique la sélection, puis remplace des universités gardées différentes et rend celles-ci', () => {
    const tool = renderTool(['tohoku-jp', 'ntu-tw']);
    let replaced: string[] = [];
    act(() => {
      replaced = tool().openSelection(sel({ choices: ['nycu-tw'] }));
    });
    expect(replaced).toEqual(['tohoku-jp', 'ntu-tw']);
    expect(tool().state).toEqual({ step: 'resultats', countryCode: 'TW', selectedSigles: ['INF3710'], term: 'hiver' });
    expect(tool().choices).toEqual(['nycu-tw']);
    expect(saved()).toEqual(['nycu-tw']);
  });

  it('les mêmes universités, dans un autre ordre : rien n’est remplacé', () => {
    const tool = renderTool(['ntu-tw', 'tohoku-jp']);
    let replaced: string[] = ['x'];
    act(() => {
      replaced = tool().openSelection(sel({ choices: ['tohoku-jp', 'ntu-tw'] }));
    });
    expect(replaced).toEqual([]);
    expect(tool().choices).toEqual(['ntu-tw', 'tohoku-jp']);
  });

  it('un lien sans université garde celles de la personne ; aucune gardée avant : rien de perdu', () => {
    const tool = renderTool(['tohoku-jp']);
    let replaced: string[] = ['x'];
    act(() => {
      replaced = tool().openSelection(sel());
    });
    expect(replaced).toEqual([]);
    expect(tool().choices).toEqual(['tohoku-jp']);

    const empty = renderTool([]);
    act(() => {
      replaced = empty().openSelection(sel({ choices: ['ntu-tw'] }));
    });
    expect(replaced).toEqual([]);
    expect(empty().choices).toEqual(['ntu-tw']);
  });

  it('efface le message des universités en trop', () => {
    const tool = renderTool(['ntu-tw', 'nycu-tw', 'ncku-tw']);
    act(() => tool().toggleChoice('tohoku-jp'));
    expect(tool().choiceError).toBe(MAX_CHOICES_MESSAGE);
    act(() => {
      tool().openSelection(sel());
    });
    expect(tool().choiceError).toBeNull();
  });
});

describe('setChoices', () => {
  it('remplace les universités gardées, sans doublon, 3 au plus', () => {
    const tool = renderTool(['ntu-tw']);
    act(() => tool().setChoices(['tohoku-jp', 'tohoku-jp', 'nycu-tw', 'ncku-tw', 'ntu-tw']));
    expect(tool().choices).toEqual(['tohoku-jp', 'nycu-tw', 'ncku-tw']);
    expect(saved()).toEqual(['tohoku-jp', 'nycu-tw', 'ncku-tw']);
  });
});
