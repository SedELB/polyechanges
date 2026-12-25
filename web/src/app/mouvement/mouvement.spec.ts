import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { texte } from '../../testing/monter';
import { Compteur } from './compteur';
import { CLE_MOUVEMENT, MouvementService } from './mouvement';
import { etendreDepuis, sensDe } from './passage';
import { tracerBranche } from './reseau';

describe('sensDe', () => {
  it.each([
    ['', 'profil', 'avant'],
    ['grille', 'universite', 'avant'],
    ['universite', 'comparer', 'avant'],
    ['comparer', 'universite', 'arriere'],
    ['correspondance', 'comparer', 'arriere'],
    ['dossier', '', 'arriere'],
    ['dossier', 'equivalences', 'avant'],
  ])('de « %s » à « %s » : %s', (de, vers, sens) => expect(sensDe(de, vers)).toBe(sens));
});

describe('etendreDepuis', () => {
  it('change d’un coup en mouvement réduit, ou sans transition dans le navigateur', () => {
    const changer = vi.fn();
    etendreDepuis(document, true, changer);
    etendreDepuis(document, false, changer);
    expect(changer).toHaveBeenCalledTimes(2);
    expect(document.documentElement.dataset['bascule']).toBeUndefined();
  });
});

describe('Compteur', () => {
  it('garde le vrai nombre dans la page, et roule chaque chiffre à sa place', async () => {
    const f = TestBed.createComponent(Compteur);
    f.componentRef.setInput('valeur', '12,5');
    await f.whenStable();
    const e = f.nativeElement as HTMLElement;
    expect(texte(e.querySelector('.lu'))).toBe('12,5');
    expect(texte(e.querySelector('.rouleau'))).toBe('');
    expect(e.querySelector('.rouleau')?.getAttribute('aria-hidden')).toBe('true');
    expect([...e.querySelectorAll<HTMLElement>('.rouleau span')].map((s) => s.dataset['signe'] ?? s.style.getPropertyValue('--n'))).toEqual(['1', '2', ',', '5']);
  });

  it('garde les unités quand le nombre s’allonge', async () => {
    const f = TestBed.createComponent(Compteur);
    f.componentRef.setInput('valeur', 9);
    await f.whenStable();
    const unite = (f.nativeElement as HTMLElement).querySelector('.chiffre');
    f.componentRef.setInput('valeur', 12);
    await f.whenStable();
    expect((f.nativeElement as HTMLElement).querySelector('.chiffre:last-child')).toBe(unite);
  });
});

describe('tracerBranche', () => {
  it('part du cours et finit à la station', () => {
    const trace = tracerBranche(10, 100, 60, 20, 200);
    expect(trace).toMatch(/^M ?10[ ,]100/);
    expect(trace).toMatch(/200$/);
  });

  it('reste droite quand la station est à la même hauteur', () => expect(tracerBranche(10, 100, 60, 100, 200)).not.toMatch(/NaN|[QCA]/));
});

describe('MouvementService', () => {
  /** Un appareil qui coupe les animations (`reduit`), ou pas. */
  const appareil = (reduit: boolean) => vi.stubGlobal('matchMedia', (requete: string) => ({ matches: reduit && requete.includes('reduced-motion'), addEventListener: () => undefined }));
  const page = () => document.documentElement.dataset['mouvement'];
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('suit l’appareil tant que la personne n’a pas choisi', () => {
    appareil(true);
    const m = TestBed.inject(MouvementService);
    expect(m.reduit()).toBe(true);
    expect(page()).toBe('non');
  });

  it('le choix pour ce site passe avant l’appareil, et reste', () => {
    appareil(true);
    TestBed.inject(MouvementService).choisir(true);
    expect(page()).toBe('oui');
    expect(localStorage.getItem(CLE_MOUVEMENT)).toBe('oui');
    TestBed.resetTestingModule();
    expect(TestBed.inject(MouvementService).reduit()).toBe(false);
    TestBed.inject(MouvementService).choisir(null);
    expect(TestBed.inject(MouvementService).reduit()).toBe(true);
    expect(localStorage.getItem(CLE_MOUVEMENT)).toBeNull();
  });

  it('signale une seule fois que l’appareil coupe les animations, et jamais sinon', () => {
    appareil(true);
    const m = TestBed.inject(MouvementService);
    expect([m.aSignaler(), m.aSignaler()]).toEqual([true, false]);
    TestBed.resetTestingModule();
    localStorage.clear();
    appareil(false);
    expect(TestBed.inject(MouvementService).aSignaler()).toBe(false);
  });
});
