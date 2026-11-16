import { createContext, useContext, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import type { SiteData } from '../../shared/siteData';
import { addChoice, loadChoices, MAX_CHOICES, saveChoices } from './logic/choices';
import type { SharedSelection } from './logic/share/selection';
import { initialState, reducer, type Action, type AppState } from './state';

/**
 * État de l’outil (étape, pays, cours, trimestre, universités gardées), tenu au-dessus des pages : il survit quand
 * on va sur une autre page et qu’on revient.
 */
export interface ToolState {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** Universités gardées qui existent dans les données chargées (aucune tant qu’elles chargent). */
  choices: string[];
  /** Message quand on veut garder une université de trop. */
  choiceError: string | null;
  /** Garde l’université, ou la retire si elle l’était déjà. */
  toggleChoice: (universityId: string) => void;
  /**
   * Rouvre une sélection partagée (données chargées) : étape, pays, cours et trimestre du lien, puis ses universités,
   * s’il en porte, à la place des universités gardées. Rend les universités gardées que le lien a remplacées : aucune
   * quand le lien n’en porte pas, ou quand ce sont les mêmes.
   */
  openSelection: (selection: SharedSelection) => string[];
  /** Remplace les universités gardées (par exemple pour reprendre celles qu’un lien a remplacées). */
  setChoices: (universityIds: string[]) => void;
}

export const MAX_CHOICES_MESSAGE = '3 universités au maximum, comme la demande officielle';

const ToolStateContext = createContext<ToolState | null>(null);

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

export function ToolStateProvider({ data, children }: { data: SiteData | null; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [storedChoices, setStoredChoices] = useState<string[]>(() => loadChoices());
  const [choiceError, setChoiceError] = useState<string | null>(null);

  // Les identifiants qui n'existent plus dans les données sont ignorés.
  const choices = data ? storedChoices.filter((id) => data.universities.some((u) => u.id === id)) : [];

  const updateChoices = (ids: string[]) => {
    setStoredChoices(ids);
    saveChoices(ids);
  };

  const toggleChoice = (id: string) => {
    if (choices.includes(id)) {
      setChoiceError(null);
      return updateChoices(choices.filter((c) => c !== id));
    }
    const result = addChoice(choices, id);
    setChoiceError(result.error === 'max' ? MAX_CHOICES_MESSAGE : null);
    if (result.error === null) updateChoices(result.ids);
  };

  const setChoices = (ids: string[]) => {
    setChoiceError(null);
    updateChoices([...new Set(ids)].slice(0, MAX_CHOICES));
  };

  const openSelection = (selection: SharedSelection): string[] => {
    const { step, countryCode, sigles, term } = selection;
    dispatch({ type: 'openSelection', selection: { step, countryCode, selectedSigles: sigles, term } });
    setChoiceError(null);
    // Les universités du lien ne remplacent les gardées qu'une fois la sélection appliquée, et seulement s'il en porte.
    if (selection.choices.length === 0 || sameIds(selection.choices, choices)) return [];
    const replaced = choices;
    setChoices(selection.choices);
    return replaced;
  };

  return (
    <ToolStateContext.Provider value={{ state, dispatch, choices, choiceError, toggleChoice, openSelection, setChoices }}>
      {children}
    </ToolStateContext.Provider>
  );
}

/** État de l’outil ; à appeler sous `ToolStateProvider` (posé par App pour tout le site). */
export function useToolState(): ToolState {
  const value = useContext(ToolStateContext);
  if (!value) throw new Error('useToolState doit être appelé sous ToolStateProvider.');
  return value;
}
