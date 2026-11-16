import { describe, expect, it } from 'vitest';
import { initialState, reducer, type AppState } from './state';

describe('reducer', () => {
  it('« openSelection » remplace étape, pays, cours et trimestre', () => {
    const current: AppState = { step: 'cours', countryCode: 'JP', selectedSigles: ['INF2610'], term: 'automne' };
    const selection: AppState = { step: 'resultats', countryCode: 'TW', selectedSigles: ['INF3710', 'LOG3430'], term: 'hiver' };
    const next = reducer(current, { type: 'openSelection', selection });
    expect(next).toEqual(selection);
    // Copie : l’état ne partage pas la liste de la sélection.
    expect(next.selectedSigles).not.toBe(selection.selectedSigles);
    expect(reducer(next, { type: 'openSelection', selection: initialState })).toEqual(initialState);
  });

  it('les autres actions ne changent pas', () => {
    const state = reducer(initialState, { type: 'chooseCountry', countryCode: 'TW' });
    expect(state).toEqual({ ...initialState, countryCode: 'TW', step: 'cours' });
    expect(reducer(state, { type: 'setTerm', term: 'hiver' }).term).toBe('hiver');
  });
});
