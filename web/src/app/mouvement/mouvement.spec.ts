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

  it('s’anime par défaut, même si l’appareil coupe les animations', () => {
    appareil(true);
    const m = TestBed.inject(MouvementService);
    expect([m.reduit(), m.prefere(), page()]).toEqual([false, true, 'oui']);
  });

  it.each([
    [false, 'non', true],
    [null, 'appareil', true],
    [true, 'oui', false],
  ])('le choix %s est gardé d’une visite à l’autre', (choix, garde, reduit) => {
    appareil(true);
    TestBed.inject(MouvementService).choisir(choix);
    expect([localStorage.getItem(CLE_MOUVEMENT), page()]).toEqual([garde, reduit ? 'non' : 'oui']);
    TestBed.resetTestingModule();
    const m = TestBed.inject(MouvementService);
    expect([m.prefere(), m.reduit()]).toEqual([choix, reduit]);
  });

  it('propose une seule fois de couper les animations, si l’appareil les coupe et que rien n’est choisi', () => {
    appareil(true);
    const m = TestBed.inject(MouvementService);
    expect([m.aSignaler(), m.aSignaler()]).toEqual([true, false]);
    TestBed.resetTestingModule();
    localStorage.clear();
    appareil(false);
    expect(TestBed.inject(MouvementService).aSignaler()).toBe(false);
    appareil(true);
    TestBed.resetTestingModule();
    TestBed.inject(MouvementService).choisir(true);
    expect(TestBed.inject(MouvementService).aSignaler()).toBe(false);
  });
});
