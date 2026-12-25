import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GRILLE } from '../../testing/donnees-exemple';
import { texte } from '../../testing/monter';
import { avertissements } from './regles';
import { Trimestres } from './trimestres';

describe('Trimestres', () => {
  function rendre(dejaCompletes: string[] = [], aFaireEnEchange: string[] = [], grille = GRILLE) {
    const choix = { dejaCompletes, aFaireEnEchange };
    const fixture = TestBed.createComponent(Trimestres);
    fixture.componentRef.setInput('grille', grille);
    fixture.componentRef.setInput('choix', choix);
    fixture.componentRef.setInput('mode', 'complete');
    fixture.componentRef.setInput('avertissements', avertissements(grille, choix));
    const clics: string[][] = [];
    fixture.componentInstance.clicTrimestre.subscribe((s) => clics.push(s));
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
      clics,
      glisser,
      sigles: () => [...element.querySelectorAll('.fiches .sigle')].map(texte),
      fleche: (nom: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${nom}"]`),
      detecter: () => fixture.detectChanges(),
    };
  }

  it('montre un trimestre à la fois ; les flèches s’arrêtent aux deux bouts', () => {
    const { sigles, fleche, detecter, element } = rendre();
    expect(sigles()).toEqual(['EXM1000']);
    expect(fleche('Trimestre précédent')?.disabled).toBe(true);
    fleche('Trimestre suivant')?.click();
    detecter();
    expect(sigles()).toEqual(['EXM2000']);
    fleche('Trimestre suivant')?.click();
    detecter();
    expect(sigles()).toEqual(['EXM3000']);
    // Le dernier n'a qu'une case à remplir.
    fleche('Trimestre suivant')?.click();
    detecter();
    expect(sigles()).toEqual(['Section d’exemple']);
    expect(element.querySelector('.fiche')?.hasAttribute('data-case')).toBe(true);
    expect(fleche('Trimestre suivant')?.disabled).toBe(true);
  });

  it('« Tout cocher » envoie tous les cours du trimestre, et devient « Tout décocher »', () => {
    // Deux cours le même trimestre ; un seul cours n'a pas besoin du bouton.
    const [premier, deuxieme] = GRILLE.cours;
    const grille = { ...GRILLE, cours: [premier, { ...deuxieme, position: premier.position }] };
    const { element, clics } = rendre([], [], grille);
    const tout = element.querySelector<HTMLButtonElement>('button.tout');
    expect(texte(tout)).toContain('Tout cocher');
    tout?.click();
    expect(clics).toEqual([['EXM1000', 'EXM2000']]);
    expect(texte(rendre(['EXM1000', 'EXM2000'], [], { ...grille, sectionsVides: [] }).element.querySelector('button.tout'))).toContain('Tout décocher');
    expect(rendre().element.querySelector('button.tout')).toBeNull();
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
