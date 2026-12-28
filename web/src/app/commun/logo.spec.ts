import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { tourDuMonde } from '../mouvement/envol';
import { CLE_MOUVEMENT, MouvementService } from '../mouvement/mouvement';
import { CLICS_ENVOL, Logo } from './logo';
import { MessagesService } from './messages';

describe('Logo', () => {
  const message = () => TestBed.inject(MessagesService).courant()?.texte;

  it('cinq clics de suite : bon échange ; des clics espacés ne comptent pas', () => {
    vi.useFakeTimers();
    // Sans vol : le message vient tout de suite.
    TestBed.inject(MouvementService).choisir(false);
    const logo = TestBed.createComponent(Logo).componentInstance;
    for (let i = 1; i < CLICS_ENVOL; i++) logo.toucher();
    vi.advanceTimersByTime(2000);
    logo.toucher();
    expect(message()).toBeUndefined();
    for (let i = 1; i < CLICS_ENVOL; i++) logo.toucher();
    expect(message()).toBe('Bon échange\u00a0!');
    vi.useRealTimers();
    localStorage.removeItem(CLE_MOUVEMENT);
  });

  it('le vol part du logo, sort à droite, revient par la gauche et se pose, sans angle brusque', () => {
    for (const [l, h] of [[390, 844], [1440, 900], [2560, 1300]]) {
      const { aller, retour, escales } = tourDuMonde([44, 22], [42, 28], l, h);
      expect(aller.points[0]).toEqual([44, 22]);
      expect(aller.points.at(-1)![0]).toBeGreaterThan(l);
      expect(retour.points[0][0]).toBeLessThan(0);
      expect(retour.points.at(-1)!.map(Math.round)).toEqual([42, 28]);
      for (const { angles } of [aller, retour]) for (let i = 1; i < angles.length; i++) expect(Math.abs(angles[i] - angles[i - 1])).toBeLessThan(0.2);
      const instants = [...aller.instants, ...retour.instants];
      expect(instants.every((t, i) => i === 0 || t > instants[i - 1])).toBe(true);
      expect(escales).toHaveLength(4);
    }
  });
});
