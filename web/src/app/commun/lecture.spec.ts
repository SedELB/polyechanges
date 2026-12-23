import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { lecture } from './lecture';

describe('lecture', () => {
  it('ne relit que si la clé change : sinon l’écran se viderait le temps de la relecture', async () => {
    const demandee = signal(true);
    const remplie = signal(false);
    const lues: string[] = [];
    const l = TestBed.runInInjectionContext(() =>
      lecture(
        () => (demandee() || remplie() ? 'EXA' : null),
        (cle) => {
          lues.push(cle);
          return Promise.resolve({ etat: 'ok' as const, donnees: cle });
        },
      ),
    );
    TestBed.tick();
    await Promise.resolve();
    expect(l()).toEqual({ etat: 'ok', donnees: 'EXA' });

    remplie.set(true);
    demandee.set(false);
    TestBed.tick();
    expect(l()).not.toBeNull();
    expect(lues).toEqual(['EXA']);

    l.recharger();
    TestBed.tick();
    expect(lues).toEqual(['EXA', 'EXA']);
    remplie.set(false);
    TestBed.tick();
    expect(l()).toBeNull();
  });
});
