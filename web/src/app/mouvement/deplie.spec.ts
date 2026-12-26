import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Bande, Ligne } from '../correspondance/notions';
import { balancer, Deplie, type Place } from './deplie';
import { MouvementService } from './mouvement';

const bande: Place[] = [[0, 0], [20, 0], [40, 0], [60, 0]];
const ligne: Place[] = [[0, 50], [0, 70], [0, 90], [0, 110]];

describe('balancer : de la bande à la ligne', () => {
  it('part de la bande et finit exactement sur la ligne', () => {
    expect(balancer(bande, ligne, 0).map((p) => p.place)).toEqual(bande);
    expect(balancer(bande, ligne, 1).map((p) => p.place)).toEqual(ligne);
    expect(balancer(bande, ligne, 1.2).map((p) => p.place)).toEqual(ligne);
  });

  it('le premier point part d’abord, les autres le suivent', () => {
    const parts = balancer(bande, ligne, 0.4).map((p) => p.part);
    expect(parts).toEqual([...parts].sort((a, b) => b - a));
    expect(parts[0]).toBeGreaterThan(parts[3]);
  });

  it('la fermeture est l’ouverture à l’envers', () => {
    const aller = balancer(bande, ligne, 0.3).map((p) => p.place);
    const retour = balancer(ligne, bande, 0.7, true).map((p) => p.place);
    aller.forEach(([x, y], i) => {
      expect(retour[i][0]).toBeCloseTo(x);
      expect(retour[i][1]).toBeCloseTo(y);
    });
  });

  it('un seul point se déplace aussi', () => {
    expect(balancer([[0, 0]], [[0, 50]], 0.5)[0].place[1]).toBeGreaterThan(0);
  });
});

@Component({
  imports: [Bande, Deplie, Ligne],
  template: `<details appDeplie>
    <summary>Cours<app-bande [notions]="notions" /></summary>
    <app-ligne [notions]="notions" />
  </details>`,
})
class Hote {
  readonly notions = [
    { libelle: 'tri', trouvee: true },
    { libelle: 'graphes', trouvee: false },
    { libelle: 'ensembles', trouvee: true },
  ];
}

describe('Deplie', () => {
  afterEach(() => vi.restoreAllMocks());

  function rendre(reduit = false) {
    TestBed.configureTestingModule({ providers: [{ provide: MouvementService, useValue: { reduit: () => reduit } }] });
    // Sans mise en page dans les tests : la bande est à y = 0, la ligne à y = 100.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const y = this.tagName === 'I' && this.closest('app-ligne') ? 100 : 0;
      return { left: 0, top: y, width: 0, height: 0 } as DOMRect;
    });
    const images: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => images.push(f));
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => images.splice(0));
    const fixture = TestBed.createComponent(Hote);
    fixture.detectChanges();
    const bloc = (fixture.nativeElement as HTMLElement).querySelector('details')!;
    return {
      bloc,
      cliquer: () => bloc.querySelector('summary')!.click(),
      image: (t: number) => images.splice(0).forEach((f) => f(t)),
      points: () => [...bloc.querySelectorAll('.passage-notions circle')].map((c) => Number(c.getAttribute('cy'))),
    };
  }

  it('part à la deuxième image, même tardive, comme le bloc qui s’agrandit', () => {
    const { bloc, cliquer, image, points } = rendre();
    const t = performance.now();
    cliquer();
    expect(bloc.open).toBe(true);
    image(t);
    image(t + 500);
    expect(points()).toEqual([0, 0, 0]);
    image(t + 850);
    expect(points()[0]).toBeGreaterThan(0);
    expect(points()[2]).toBeLessThan(100);
    image(t + 1201);
    expect(points()).toEqual([]);
  });

  it('recliqué en chemin, repart d’où sont les points', () => {
    const { bloc, cliquer, image, points } = rendre();
    cliquer();
    image(990);
    image(1000);
    image(1350);
    const enChemin = points();
    cliquer();
    expect(bloc.open).toBe(false);
    expect(points()).toEqual(enChemin);
    expect(bloc.querySelectorAll('.passage-notions')).toHaveLength(1);
  });

  it('sans animations, s’ouvre tout de suite', () => {
    const { bloc, cliquer, points } = rendre(true);
    cliquer();
    expect(bloc.open).toBe(true);
    expect(points()).toEqual([]);
  });
});
