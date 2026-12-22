import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FICHIERS_EXEMPLE } from '../../testing/servir';
import { monter, texte } from '../../testing/monter';
import { MessagesService } from '../commun/messages';
import { ParcoursService } from '../parcours/parcours';
import { EtapeProfil } from './profil';

describe('EtapeProfil', () => {
  const choisir = (select: HTMLSelectElement | null, valeur: string) => {
    if (!select) throw new Error('liste absente');
    select.value = valeur;
    select.dispatchEvent(new Event('change'));
  };

  it('montre les programmes ; ceux en construction sont à part et ne se choisissent pas', async () => {
    const { element } = await monter(EtapeProfil, { profil: false });
    const options = [...element.querySelectorAll<HTMLOptionElement>('#programme option')].slice(1);
    expect(options.map((o) => [texte(o), o.disabled])).toEqual([
      ['Programme d’exemple A', false],
      ['Programme d’exemple B', true],
    ]);
    expect(element.querySelector('#programme optgroup')?.getAttribute('label')).toBe('En construction');
    expect(element.querySelector('#cohorte')).toBeNull();
  });

  it('enchaîne programme, cohorte et concentration, dit ce qui manque, puis ouvre la grille', async () => {
    const { element, attendre } = await monter(EtapeProfil, { profil: false });
    expect(texte(element.querySelector('app-suite'))).toContain('Il reste à choisir ton programme');
    choisir(element.querySelector('#programme'), 'EXA');
    await attendre();
    choisir(element.querySelector('#cohorte'), 'A2000-H2001');
    await attendre();
    expect(texte(element.querySelector('app-suite'))).toContain('Il reste à choisir ta concentration');
    expect(element.querySelector('app-suite a')).toBeNull();
    choisir(element.querySelector('#concentration'), 'exemple');
    await attendre();
    expect(TestBed.inject(ParcoursService).cleGrille()).toBe('EXA/A2000-H2001/exemple');
    expect(element.querySelector('app-suite a')?.getAttribute('href')).toContain('/grille');
  });

  it('annule un changement de profil', async () => {
    const { element, attendre } = await monter(EtapeProfil);
    choisir(element.querySelector('#programme'), '');
    await attendre();
    const parcours = TestBed.inject(ParcoursService);
    expect(parcours.cleGrille()).toBeNull();
    TestBed.inject(MessagesService).annuler();
    expect(parcours.cleGrille()).toBe('EXA/A2000-H2001/exemple');
  });

  it('affiche « Non disponible » si la liste des programmes manque', async () => {
    const { ['data/programmes.json']: _, ...sans } = FICHIERS_EXEMPLE;
    const { element } = await monter(EtapeProfil, { fichiers: sans });
    expect(element.textContent).toContain('Programmes : Non disponible');
  });
});
