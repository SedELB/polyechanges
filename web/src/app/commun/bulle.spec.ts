import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bulle, DELAI_BULLE } from './bulle';

@Component({ imports: [Bulle], template: `<button appBulle="Retirer le cours">x</button><button [appBulle]="null">y</button>` })
class Essai {}

describe('Bulle', () => {
  let montrees = 0;
  let fermees = 0;
  beforeEach(() => {
    montrees = fermees = 0;
    // jsdom n'a pas de `popover` : on compte seulement les ouvertures.
    Object.assign(HTMLElement.prototype, { showPopover: () => montrees++, hidePopover: () => fermees++ });
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
    document.querySelectorAll('.bulle').forEach((b) => b.remove());
  });

  function rendre() {
    const fixture = TestBed.createComponent(Essai);
    fixture.detectChanges();
    document.body.append(fixture.nativeElement);
    return { fixture, boutons: [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')] };
  }

  it('s’ouvre après un court survol, une seule pour tout le site, et se ferme en sortant', () => {
    const { boutons } = rendre();
    boutons[0].dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(DELAI_BULLE - 1);
    expect(montrees).toBe(0);
    vi.advanceTimersByTime(1);
    expect(montrees).toBe(1);
    expect(document.querySelector('.bulle')?.textContent).toBe('Retirer le cours');
    boutons[0].dispatchEvent(new Event('mouseleave'));
    expect(fermees).toBe(1);
    boutons[0].dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(DELAI_BULLE);
    expect(document.querySelectorAll('.bulle')).toHaveLength(1);
  });

  it('ne s’ouvre pas sans texte, ni si on ne fait que passer, ni si l’élément disparaît', () => {
    const { boutons, fixture } = rendre();
    boutons[1].dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(DELAI_BULLE);
    boutons[0].dispatchEvent(new Event('mouseenter'));
    boutons[0].dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(DELAI_BULLE);
    boutons[0].dispatchEvent(new Event('mouseenter'));
    fixture.destroy();
    vi.advanceTimersByTime(DELAI_BULLE);
    expect(montrees).toBe(0);
  });

  it('se ferme avec Échap et quand la page défile', () => {
    const { boutons } = rendre();
    for (const e of [new KeyboardEvent('keydown', { key: 'Escape' }), new Event('scroll')]) {
      const avant = fermees;
      boutons[0].dispatchEvent(new Event('mouseenter'));
      vi.advanceTimersByTime(DELAI_BULLE);
      const ouverture = fermees;
      document.dispatchEvent(e);
      expect(fermees).toBe(ouverture + 1);
      expect(fermees).toBeGreaterThan(avant);
    }
  });
});
