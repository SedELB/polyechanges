import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DUREE_MESSAGE, MessagesService, ZoneMessage } from './messages';

describe('MessagesService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('disparaît seul, sauf pendant le survol ou le focus', () => {
    const m = TestBed.inject(MessagesService);
    m.dire('Fait');
    vi.advanceTimersByTime(DUREE_MESSAGE - 1);
    expect(m.courant()?.texte).toBe('Fait');
    m.suspendre();
    vi.advanceTimersByTime(DUREE_MESSAGE * 5);
    expect(m.courant()?.texte).toBe('Fait');
    m.reprendre();
    vi.advanceTimersByTime(DUREE_MESSAGE);
    expect(m.courant()).toBeNull();
  });

  it('reste peu de temps : trois secondes', () => expect(DUREE_MESSAGE).toBe(3000));

  it('annule une seule fois, et un nouveau message remplace l’ancien', () => {
    const m = TestBed.inject(MessagesService);
    const premier = vi.fn();
    const second = vi.fn();
    m.dire('Un', premier);
    m.dire('Deux', second);
    m.annuler();
    m.annuler();
    expect(premier).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(m.courant()).toBeNull();
  });

  it('annule avec Ctrl+Z, seulement quand il y a quelque chose à annuler', () => {
    TestBed.createComponent(ZoneMessage).detectChanges();
    const m = TestBed.inject(MessagesService);
    const ctrlZ = () => {
      const e = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true });
      document.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(ctrlZ()).toBe(false);
    const annuler = vi.fn();
    m.dire('Fait', annuler);
    expect(ctrlZ()).toBe(true);
    expect(annuler).toHaveBeenCalledTimes(1);
    expect(ctrlZ()).toBe(false);
  });
});
