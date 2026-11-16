import { createContext, useContext, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import type { SiteData } from '../../shared/siteData';
import { addChoice, loadChoices, saveChoices } from './logic/choices';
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
}

export const MAX_CHOICES_MESSAGE = '3 universités au maximum, comme la demande officielle';

const ToolStateContext = createContext<ToolState | null>(null);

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

  return (
    <ToolStateContext.Provider value={{ state, dispatch, choices, choiceError, toggleChoice }}>{children}</ToolStateContext.Provider>
  );
}

/** État de l’outil ; à appeler sous `ToolStateProvider` (posé par App pour tout le site). */
export function useToolState(): ToolState {
  const value = useContext(ToolStateContext);
  if (!value) throw new Error('useToolState doit être appelé sous ToolStateProvider.');
  return value;
}
