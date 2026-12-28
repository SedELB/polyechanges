import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { MouvementService } from './mouvement';

/** Distance (px) où l'attraction commence, nulle au loin et entière sur l'élément ; part du chemin faite ; plus grand écart (px). */
const PORTEE = 75;
const ATTRAIT = 0.125;
const ECART = 7;
/** Le ressort, sans rebond : plus c'est petit, plus il est lent. */
const RAIDEUR = 12.5;

/**
 * Vient doucement vers la souris quand elle approche. À garder pour l'action principale de l'accueil : ailleurs, un bouton qui bouge se
 * vise moins bien. Rien au toucher, ni sans animations.
 */
@Directive({ selector: '[appAimant]' })
export class Aimant {
  constructor() {
    const e = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const document = inject(DOCUMENT);
    const mouvement = inject(MouvementService);
    const fin = inject(DestroyRef);
    const [place, vitesse, but] = [[0, 0], [0, 0], [0, 0]];
    let souris: readonly [number, number] | null = null;
    let [image, avant] = [0, 0];

    const viser = (): void => {
      but.fill(0);
      // Mesuré dans son parent, sans son propre déplacement : sinon il se court après.
      const cadre = souris && e.offsetParent?.getBoundingClientRect();
      if (!souris || !cadre) return;
      const ecarts = [souris[0] - cadre.left - e.offsetLeft - e.offsetWidth / 2, souris[1] - cadre.top - e.offsetTop - e.offsetHeight / 2];
      const dehors = Math.hypot(Math.max(0, Math.abs(ecarts[0]) - e.offsetWidth / 2), Math.max(0, Math.abs(ecarts[1]) - e.offsetHeight / 2));
      const pres = Math.max(0, 1 - dehors / PORTEE);
      const force = pres * pres * (3 - 2 * pres);
      for (const axe of [0, 1]) but[axe] = force * ECART * Math.tanh((ecarts[axe] * ATTRAIT) / ECART);
    };

    const avancer = (maintenant: number): void => {
      const dt = Math.min(0.032, (maintenant - avant) / 1000);
      avant = maintenant;
      viser();
      let calme = true;
      for (const axe of [0, 1]) {
        vitesse[axe] += (RAIDEUR * RAIDEUR * (but[axe] - place[axe]) - 2 * RAIDEUR * vitesse[axe]) * dt;
        place[axe] += vitesse[axe] * dt;
        if (Math.abs(but[axe] - place[axe]) > 0.02 || Math.abs(vitesse[axe]) > 0.1) calme = false;
      }
      if (mouvement.reduit() || (calme && !but[0] && !but[1])) {
        place.fill(0);
        vitesse.fill(0);
        calme = true;
      }
      e.style.translate = place[0] || place[1] ? `${place[0].toFixed(2)}px ${place[1].toFixed(2)}px` : '';
      image = calme ? 0 : document.defaultView!.requestAnimationFrame(avancer);
    };

    afterNextRender(() => {
      const fenetre = document.defaultView;
      if (!fenetre) return;
      const arret = new AbortController();
      const reveiller = (): void => {
        if (image || mouvement.reduit()) return;
        avant = fenetre.performance.now();
        image = fenetre.requestAnimationFrame(avancer);
      };
      const options = { passive: true, signal: arret.signal };
      document.addEventListener(
        'pointermove',
        ({ pointerType, clientX, clientY }) => {
          if (pointerType !== 'mouse') return;
          souris = [clientX, clientY];
          reveiller();
        },
        options,
      );
      document.documentElement.addEventListener(
        'pointerleave',
        () => {
          souris = null;
          reveiller();
        },
        options,
      );
      fin.onDestroy(() => {
        arret.abort();
        fenetre.cancelAnimationFrame(image);
      });
    });
  }
}
