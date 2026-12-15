import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Universite } from '@shared/mvp';
import { beforeEach, describe, expect, it } from 'vitest';
import { UNIVERSITES } from '../../testing/donnees-exemple';
import { stabiliser } from '../../testing/stabiliser';
import { CLE_UNIVERSITE } from '../parcours/parcours';
import { EtapeUniversite } from './universite';

/** Les universités d'exemple, la première placée sur le globe. */
const universites: Universite[] = [
  { ...UNIVERSITES[0], pays: 'KR', coordonnees: { lat: 37.5, lng: 127, source: UNIVERSITES[0].moveOn.places!.source } },
  UNIVERSITES[1],
];

describe('EtapeUniversite', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  async function rendre(liste: Universite[] = universites) {
    const fixture = TestBed.createComponent(EtapeUniversite);
    fixture.detectChanges();
    http.expectOne('data/universites.json').flush(liste);
    await stabiliser(fixture);
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('propose les pays des universités, avec leur nom en français', async () => {
    const { element } = await rendre();
    const options = [...element.querySelectorAll<HTMLOptionElement>('#pays option')].map((o) => o.value);
    expect(options).toEqual(['', 'BB', 'KR']);
    expect(element.querySelector('#pays')?.textContent).toContain('Corée du Sud');
  });

  it('cache la liste « Sans position sur le globe » quand toutes les universités sont placées', async () => {
    const { element } = await rendre([universites[0]]);
    expect(element.querySelector('.sans-position')).toBeNull();
    expect(element.textContent).not.toContain('Sans position sur le globe');
  });

  it('ouvre la fiche : textes MoveOn tels quels avec leur source, « Non disponible » sinon', async () => {
    const { fixture, element } = await rendre();
    const bouton = [...element.querySelectorAll<HTMLButtonElement>('.sans-position button')].find((b) => b.textContent?.includes('BB'));
    bouton?.click();
    await stabiliser(fixture);
    expect(element.querySelector('.fiche h2')?.textContent).toBe('Université d’exemple BB');
    expect(element.querySelectorAll('.fiche dd.non-disponible')).toHaveLength(4);
  });

  it('sélectionne puis désélectionne l’université pour la correspondance, et la garde', async () => {
    localStorage.setItem(CLE_UNIVERSITE, 'exemple-aa');
    const { fixture, element } = await rendre();
    expect(element.querySelector('.fiche h2')?.textContent).toBe('Université d’exemple AA');
    expect(element.querySelector('.fiche .texte-moveon')?.textContent).toBe('Texte d’exemple');
    expect(element.querySelector('.fiche a')?.getAttribute('href')).toBe('https://example.org/exemple');
    const bouton = element.querySelector<HTMLButtonElement>('.fiche button');
    expect(bouton?.getAttribute('aria-pressed')).toBe('true');
    bouton?.click();
    await stabiliser(fixture);
    expect(bouton?.getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem(CLE_UNIVERSITE)).toBeNull();
    expect(element.querySelector('.choisie')?.textContent).toContain('aucune');
  });
});
