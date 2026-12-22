import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { texte } from '../../testing/monter';
import { avertissements } from './regles';
import { Trimestres } from './trimestres';

describe('Trimestres', () => {
  function rendre(dejaCompletes: string[] = [], aFaireEnEchange: string[] = []) {
    const choix = { dejaCompletes, aFaireEnEchange };
    const fixture = TestBed.createComponent(Trimestres);
    fixture.componentRef.setInput('grille', GRILLE);
    fixture.componentRef.setInput('choix', choix);
    fixture.componentRef.setInput('mode', 'complete');
    fixture.componentRef.setInput('avertissements', avertissements(GRILLE, choix));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const glisser = (de: [number, number], a: [number, number]) => {
      const evenement = (type: string, cle: string, [x, y]: [number, number]) =>
        Object.assign(new Event(type), { touches: [], [cle]: [{ clientX: x, clientY: y }] });
      element.querySelector('.fiches')?.dispatchEvent(evenement('touchstart', 'touches', de));
      element.querySelector('.fiches')?.dispatchEvent(evenement('touchend', 'changedTouches', a));
      fixture.detectChanges();
    };
    return {
      element,
      glisser,
      sigles: () => [...element.querySelectorAll('.fiches .sigle')].map(texte),
      fleche: (nom: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${nom}"]`),
      detecter: () => fixture.detectChanges(),
    };
  }

  it('montre un trimestre à la fois ; les flèches s’arrêtent aux deux bouts', () => {
    const { sigles, fleche, detecter } = rendre();
    expect(sigles()).toEqual(['EXM1000']);
    expect(fleche('Trimestre précédent')?.disabled).toBe(true);
    fleche('Trimestre suivant')?.click();
    detecter();
    expect(sigles()).toEqual(['EXM2000']);
    fleche('Trimestre suivant')?.click();
    detecter();
    expect(sigles()).toEqual(['EXM3000']);
    expect(fleche('Trimestre suivant')?.disabled).toBe(true);
  });

  it('s’ouvre sur le premier trimestre qui n’est pas complété', () => {
    expect(rendre(['EXM1000']).sigles()).toEqual(['EXM2000']);
  });

  it('change de trimestre d’un glissement horizontal, pas d’un défilement vertical', () => {
    const { sigles, glisser } = rendre();
    glisser([300, 100], [280, 400]);
    expect(sigles()).toEqual(['EXM1000']);
    glisser([300, 100], [100, 120]);
    expect(sigles()).toEqual(['EXM2000']);
    glisser([100, 100], [300, 110]);
    expect(sigles()).toEqual(['EXM1000']);
  });

  it('écrit les préalables et l’avertissement en toutes lettres', () => {
    const { element, sigles } = rendre(['EXM1000'], ['EXM3000']);
    expect(sigles()).toEqual(['EXM2000']);
    expect(texte(element.querySelector('.details'))).toBe('Préalable : EXM1000 et 1 crédits');
  });
});
