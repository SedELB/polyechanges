import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Bulle } from './bulle';
import { Icone } from './icone';

let compteur = 0;

/**
 * Aide en contexte : un bouton à côté de ce qu'il explique, et un panneau `popover` du navigateur (Échap et clic à
 * l'extérieur le ferment, le focus revient au bouton).
 */
@Component({
  selector: 'app-aide',
  imports: [Bulle, Icone],
  template: `
    <button
      type="button"
      class="bouton"
      [class.icone]="forme() === 'icone'"
      [class.lien]="forme() === 'lien'"
      [attr.popovertarget]="id"
      [style.anchor-name]="ancre"
      [appBulle]="forme() === 'icone' ? libelle() : ''"
      [attr.aria-label]="forme() === 'icone' ? libelle() : null"
    >
      <app-icone [class.alerte]="icone() === 'alerte'" [nom]="icone()" [taille]="20" />{{ forme() === 'icone' ? '' : libelle() }}
    </button>
    <div popover class="panneau" [id]="id" role="note" [attr.aria-label]="libelle()" [style.position-anchor]="ancre">
      <div class="texte"><ng-content /></div>
      <button type="button" class="bouton" [attr.popovertarget]="id" popovertargetaction="hide">Fermer</button>
    </div>
  `,
  styles: `
    /* Dans une phrase ou sous un titre : un lien discret, sans cadre. */
    .lien {
      gap: var(--e1);
      min-height: var(--e6);
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font-size: var(--t-petit);
      font-weight: 500;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .lien:hover {
      text-decoration-thickness: 2px;
    }

    /* Le panneau est dans la page, pas dans ce qui l'entoure : ni le texte d'une ligne, ni les couleurs d'une bannière. */
    [popover] {
      color: var(--encre);
      font-size: var(--t-corps);
      white-space: normal;
      max-width: min(26rem, calc(100vw - 2 * var(--e4)));
      margin: auto;
      padding: var(--e5);
      box-shadow: var(--o-dessus);
    }

    [popover]:popover-open {
      display: grid;
      gap: var(--e4);
      justify-items: start;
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
  `,
  host: { class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Aide {
  /** La question à laquelle le panneau répond (ex. « Comment est-ce calculé ? »). */
  readonly libelle = input.required<string>();
  readonly icone = input<'aide' | 'alerte'>('aide');
  /** Un bouton, une icône seule (sa question au survol), ou un lien discret sous un titre. */
  readonly forme = input<'bouton' | 'icone' | 'lien'>('bouton');
  protected readonly id = `aide-${++compteur}`;
  protected readonly ancre = `--${this.id}`;
}
