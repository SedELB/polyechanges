import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Icone } from '../commun/icone';
import { IdentiteService } from './identite';

/** Le rond de l'étudiant : ses initiales, ou une silhouette tant qu'il n'a pas écrit son nom. Décoratif. */
@Component({
  selector: 'app-rond',
  imports: [Icone],
  template: `
    @if (identite.initiales(); as i) {
      {{ i }}
    } @else {
      <app-icone nom="profil" [taille]="grand() ? 32 : 20" />
    }
  `,
  styles: `
    :host {
      --rond: var(--primaire);
      display: inline-grid;
      flex: none;
      place-items: center;
      width: var(--e6);
      height: var(--e6);
      border-radius: 50%;
      background: var(--rond);
      color: var(--sur-primaire);
      font-size: var(--t-petit);
      font-weight: 700;
      line-height: 1;
      transition: background var(--d-court) var(--entree);
    }

    :host(.grand) {
      width: var(--e8);
      height: var(--e8);
      font-size: var(--t-titre-3);
    }

    :host([data-couleur='magenta']) {
      --rond: var(--echange);
    }

    :host([data-couleur='vert']) {
      --rond: var(--succes);
    }

    :host([data-couleur='ambre']) {
      --rond: var(--alerte);
    }
  `,
  host: { 'aria-hidden': 'true', '[class.grand]': 'grand()', '[attr.data-couleur]': 'identite.couleur()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Rond {
  protected readonly identite = inject(IdentiteService);
  readonly grand = input(false);
}
