import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { texte } from '../../testing/monter';
import { Combo, type OptionCombo } from './combo';

const OPTIONS: OptionCombo[] = [
  { valeur: 'KR', libelle: 'Corée du Sud', detail: '4 universités' },
  { valeur: 'DK', libelle: 'Danemark', detail: '1 université' },
  { valeur: 'ES', libelle: 'Espagne', detail: '9 universités' },
];

describe('Combo', () => {
  function rendre(valeur: string | null = null) {
    const fixture = TestBed.createComponent(Combo);
    const choix: (string | null)[] = [];
    fixture.componentRef.setInput('id', 'pays');
    fixture.componentRef.setInput('etiquette', 'Pays');
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('valeur', valeur);
    fixture.componentInstance.choisie.subscribe((v) => {
      choix.push(v);
      fixture.componentRef.setInput('valeur', v);
    });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const champ = element.querySelector('input')!;
    const faire = (action: () => void) => {
      action();
      fixture.detectChanges();
    };
    return {
      element,
      champ,
      choix,
      ouvrir: () => faire(() => champ.click()),
      ecrire: (t: string) =>
        faire(() => {
          champ.value = t;
          champ.dispatchEvent(new Event('input'));
        }),
      touche: (key: string) => faire(() => champ.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))),
      quitter: () => faire(() => champ.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))),
      cliquer: (e: Element | null) => faire(() => (e as HTMLElement).click()),
      liste: () => (element.querySelector('ul')!.hidden ? null : [...element.querySelectorAll('li')].map(texte)),
    };
  }

  it('relie l’étiquette au champ, et à lui seul', () => {
    @Component({ template: `<app-combo id="pays" etiquette="Pays" [options]="[]" />`, imports: [Combo] })
    class Hote {}
    const fixture = TestBed.createComponent(Hote);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect([...element.querySelectorAll('#pays')].map((e) => e.tagName)).toEqual(['INPUT']);
    expect(element.querySelector('label')?.htmlFor).toBe('pays');
  });

  it('s’ouvre avec tous les choix, et se filtre en écrivant, sans accents', () => {
    const { ouvrir, ecrire, liste } = rendre();
    expect(liste()).toBeNull();
    ouvrir();
    expect(liste()).toHaveLength(3);
    ecrire('coree');
    expect(liste()).toEqual(['Corée du Sud 4 universités']);
    ecrire('zzz');
    expect(liste()).toEqual(['Rien ne correspond à « zzz »']);
  });

  it('Entrée choisit la première réponse ; le champ montre alors son nom', () => {
    const { champ, ecrire, touche, choix, liste } = rendre();
    ecrire('esp');
    touche('Enter');
    expect(choix).toEqual(['ES']);
    expect(champ.value).toBe('Espagne');
    expect(liste()).toBeNull();
  });

  it('se parcourt avec les flèches, en annonçant le choix actif, et boucle', () => {
    const { champ, touche, choix } = rendre();
    touche('ArrowDown');
    expect(champ.getAttribute('aria-expanded')).toBe('true');
    expect(champ.getAttribute('aria-activedescendant')).toBe('pays-0');
    touche('ArrowUp');
    expect(champ.getAttribute('aria-activedescendant')).toBe('pays-2');
    touche('Enter');
    expect(choix).toEqual(['ES']);
  });

  it('Échap et la sortie du champ remettent l’ancien choix ; un champ vidé l’efface', () => {
    const { champ, ecrire, touche, quitter, choix, ouvrir, element, cliquer } = rendre('KR');
    expect(champ.value).toBe('Corée du Sud');
    ecrire('dan');
    touche('Escape');
    expect(champ.value).toBe('Corée du Sud');
    ecrire('dan');
    quitter();
    expect(champ.value).toBe('Corée du Sud');
    expect(choix).toEqual([]);
    ecrire('');
    quitter();
    expect(choix).toEqual([null]);
    ouvrir();
    cliquer(element.querySelector('li'));
    cliquer(element.querySelector('button[aria-label="Effacer : Pays"]'));
    expect(choix).toEqual([null, 'KR', null]);
  });
});
