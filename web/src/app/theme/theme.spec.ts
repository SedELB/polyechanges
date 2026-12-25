import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLE_THEME, ThemeService } from './theme';

/** Simule la préférence du système (jsdom n'a pas de matchMedia). */
function systeme(sombre: boolean) {
  const ecouteurs: ((e: { matches: boolean }) => void)[] = [];
  const requete = {
    matches: sombre,
    addEventListener: (_: string, f: (e: { matches: boolean }) => void) => ecouteurs.push(f),
  };
  vi.stubGlobal('matchMedia', () => requete);
  return {
    changer(valeur: boolean) {
      requete.matches = valeur;
      for (const f of ecouteurs) f({ matches: valeur });
    },
  };
}

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('suit le système quand rien n’est mémorisé', () => {
    const s = systeme(true);
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('sombre');
    s.changer(false);
    expect(service.theme()).toBe('clair');
  });

  it('mémorise le choix et le pose sur <html>', () => {
    systeme(false);
    const service = TestBed.inject(ThemeService);
    service.basculer();
    expect(service.theme()).toBe('sombre');
    expect(localStorage.getItem(CLE_THEME)).toBe('sombre');
    expect(document.documentElement.dataset['theme']).toBe('sombre');
    service.basculer();
    expect(service.theme()).toBe('clair');
    expect(localStorage.getItem(CLE_THEME)).toBe('clair');
  });

  it('reprend le choix mémorisé, même contre le système', () => {
    const s = systeme(true);
    localStorage.setItem(CLE_THEME, 'clair');
    const service = TestBed.inject(ThemeService);
    expect(service.theme()).toBe('clair');
    s.changer(false);
    s.changer(true);
    expect(service.theme()).toBe('clair');
  });

  it('ignore une valeur mémorisée inconnue', () => {
    systeme(true);
    localStorage.setItem(CLE_THEME, 'violet');
    expect(TestBed.inject(ThemeService).theme()).toBe('sombre');
  });
});
