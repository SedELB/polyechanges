import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MouvementService } from '../mouvement/mouvement';
import { MessagesService } from './messages';

/** Autant de clics de suite font décoller l'avion, et le temps permis entre deux. */
export const CLICS_ENVOL = 5;
const ENTRE_CLICS = 1200;

/**
 * Le logo, dessiné dans la page : une demi-planète en coupe, du magma à la terre, et l'avion en papier qui en part. Sans cadre : le
 * carré n'existe que pour l'onglet du navigateur (`favicon.svg`). Cliqué cinq fois de suite, l'avion part en échange (`envol.ts`).
 */
@Component({
  selector: 'app-logo',
  template: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path class="terre" d="M2 64a30 30 0 0 1 60 0z" />
      <path class="croute" d="M8 64a24 24 0 0 1 48 0z" />
      <path class="magma" d="M15 64a17 17 0 0 1 34 0z" />
      <g #avion class="avion" [class.parti]="parti()" [style.--elan]="clics()">
        <path d="M17 15L52 1L28 21Z" />
        <path class="pli" d="M52 1L28 21L27 34Z" />
        <path d="M52 1L33 23L46 32Z" />
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      flex: none;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    .terre {
      fill: var(--teinte-3);
    }

    .croute {
      fill: var(--teinte-2);
    }

    .magma {
      fill: var(--teinte-1);
    }

    /* Chaque clic lui donne de l'élan. */
    .avion {
      --elan: 0;

      fill: var(--teinte-4);
      transform-box: fill-box;
      transform-origin: center;
      translate: calc(var(--elan) * 1.5px) calc(var(--elan) * -1.5px);
      rotate: calc(var(--elan) * -4deg);
      transition:
        translate var(--d-ressort) var(--ressort),
        rotate var(--d-ressort) var(--ressort);
    }

    .pli {
      fill: color-mix(in srgb, var(--teinte-4) 60%, var(--sur-vif));
    }

    .parti {
      visibility: hidden;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {
  private readonly mouvement = inject(MouvementService);
  private readonly messages = inject(MessagesService);
  private readonly avion = viewChild.required<ElementRef<SVGGElement>>('avion');
  protected readonly clics = signal(0);
  protected readonly parti = signal(false);
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  /** Le lien qui porte le logo dit chaque clic, et le pays de l'université choisie s'il y en a une. */
  toucher(pays: string | null = null): void {
    if (this.parti()) return;
    clearTimeout(this.minuterie);
    this.clics.update((n) => n + 1);
    if (this.clics() >= CLICS_ENVOL) void this.decoller(pays);
    else this.minuterie = setTimeout(() => this.clics.set(0), ENTRE_CLICS);
  }

  private async decoller(pays: string | null): Promise<void> {
    this.clics.set(0);
    if (!this.mouvement.reduit()) {
      const avion = this.avion().nativeElement;
      const ici = avion.getBoundingClientRect();
      const dessin = avion.ownerSVGElement!.getBoundingClientRect();
      const echelle = dessin.width / 64;
      // Son milieu dans le dessin du logo, quand il n'a pas d'élan.
      const repos: [number, number] = [dessin.x + 34.5 * echelle, dessin.y + 17.5 * echelle];
      const { envol } = await import('../mouvement/envol');
      this.parti.set(true);
      await envol(avion.ownerDocument, { depart: [ici.x + ici.width / 2, ici.y + ici.height / 2], repos, echelle }, pays).finally(() => this.parti.set(false));
    }
    this.messages.dire('Bon échange\u00a0!');
  }
}
