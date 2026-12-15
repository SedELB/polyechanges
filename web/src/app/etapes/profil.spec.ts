import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { COHORTES, PROGRAMMES } from '../../testing/donnees-exemple';
import { stabiliser } from '../../testing/stabiliser';
import { ParcoursService } from '../parcours/parcours';
import { EtapeProfil } from './profil';

describe('EtapeProfil', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  async function rendre() {
    const fixture = TestBed.createComponent(EtapeProfil);
    fixture.detectChanges();
    http.expectOne('data/programmes.json').flush(PROGRAMMES);
    await stabiliser(fixture);
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  function choisir(select: HTMLSelectElement | null, valeur: string) {
    if (!select) throw new Error('liste absente');
    select.value = valeur;
    select.dispatchEvent(new Event('change'));
  }

  it('montre les programmes ; ceux en construction ne sont pas sélectionnables', async () => {
    const { element } = await rendre();
    const options = [...element.querySelectorAll<HTMLOptionElement>('#programme option')].slice(1);
    expect(options.map((o) => o.textContent?.trim())).toEqual(['Programme d’exemple A', 'Programme d’exemple B — En construction']);
    expect(options.map((o) => o.disabled)).toEqual([false, true]);
  });

  it('enchaîne programme, cohorte et concentration, et les garde', async () => {
    const { fixture, element } = await rendre();
    choisir(element.querySelector('#programme'), 'EXA');
    await stabiliser(fixture);
    http.expectOne('data/cohortes/EXA.json').flush(COHORTES);
    await stabiliser(fixture);
    choisir(element.querySelector('#cohorte'), 'A2000-H2001');
    await stabiliser(fixture);
    choisir(element.querySelector('#concentration'), 'exemple');
    await stabiliser(fixture);
    expect(TestBed.inject(ParcoursService).cleGrille()).toBe('EXA/A2000-H2001/exemple');
    expect(element.querySelector<HTMLSelectElement>('#concentration')?.value).toBe('exemple');
  });

  it('affiche « Non disponible » si la liste des programmes manque', async () => {
    const fixture = TestBed.createComponent(EtapeProfil);
    fixture.detectChanges();
    http.expectOne('data/programmes.json').flush('', { status: 404, statusText: 'Not Found' });
    await stabiliser(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Programmes : Non disponible');
  });
});
