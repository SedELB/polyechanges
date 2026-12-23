import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icone } from './icone';

let compteur = 0;

/**
 * Aide en contexte : un bouton à côté de ce qu'il explique, et un panneau `popover` du navigateur (Échap et clic à
 * l'extérieur le ferment, le focus revient au bouton).
 */
@Component({
  selector: 'app-aide',
  imports: [Icone],
  template: `
    <button type="button" class="bouton" [attr.popovertarget]="id" [style.anchor-name]="ancre">
      <app-icone [class.alerte]="icone() === 'alerte'" [nom]="icone()" [taille]="20" />{{ libelle() }}
    </button>
    <div popover [id]="id" role="note" [attr.aria-label]="libelle()" [style.position-anchor]="ancre">
      <div class="texte"><ng-content /></div>
      <button type="button" class="bouton" [attr.popovertarget]="id" popovertargetaction="hide">Fermer</button>
    </div>
  `,
  styles: `
    [popover] {
      max-width: min(26rem, calc(100vw - 2 * var(--e4)));
      margin: auto;
      padding: var(--e5);
      border: 1px solid var(--contour);
      border-radius: var(--r-bloc);
      background: var(--surface);
      color: var(--encre);
      box-shadow: var(--o-dessus);
    }

    [popover]:popover-open {
      display: grid;
      gap: var(--e4);
      justify-items: start;
      animation: ouvre var(--d-court) var(--entree);
    }

    .texte {
      display: grid;
      gap: var(--e3);
    }

    @supports (position-area: bottom) {
      [popover] {
        inset: auto;
        margin: var(--e2) 0;
        position-area: bottom span-left;
        position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
      }
    }

    @keyframes ouvre {
      from {
        opacity: 0;
        transform: translateY(-0.5rem);
      }
    }
  `,
  host: { class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Aide {
  /** La question à laquelle le panneau répond (ex. « Comment est-ce calculé ? »). */
  readonly libelle = input.required<string>();
  readonly icone = input<'aide' | 'alerte'>('aide');
  protected readonly id = `aide-${++compteur}`;
  protected readonly ancre = `--${this.id}`;
}
