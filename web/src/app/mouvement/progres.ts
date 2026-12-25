import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';

/** Un écran déjà téléchargé s'ouvre avant ce délai (ms) : la ligne ne clignote pas pour rien. */
const DELAI = 180;

/** Pendant qu'un écran se télécharge, un train passe sous l'en-tête. */
@Component({
  selector: 'app-progres',
  template: `@if (actif()) {
    <span class="ligne" animate.leave="part"></span>
  }`,
  styles: `
    :host {
      position: fixed;
      inset: var(--h-tete) 0 auto;
      z-index: 30;
      height: 0.1875rem;
      overflow: clip;
      pointer-events: none;
    }

    .ligne {
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, var(--primaire) 30%, var(--echange) 70%, transparent);
      animation: passe var(--d-attente) var(--course) infinite;
    }

    .part {
      animation: paraitre var(--d-moyen) var(--sortie) reverse forwards;
    }

    @keyframes passe {
      from {
        transform: translateX(-100%);
      }

      to {
        transform: translateX(100%);
      }
    }
  `,
  host: { 'aria-hidden': 'true', class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Progres {
  protected readonly actif = signal(false);

  constructor() {
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const abonnement = inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        clearTimeout(minuterie);
        minuterie = setTimeout(() => this.actif.set(true), DELAI);
      } else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        clearTimeout(minuterie);
        this.actif.set(false);
      }
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(minuterie);
      abonnement.unsubscribe();
    });
  }
}
