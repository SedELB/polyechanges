import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Les crédits déjà choisis pour une case, sur ceux qu'elle demande ; en ambre s'ils la dépassent. */
@Component({
  selector: 'app-jauge',
  template: `
    @if (credits(); as c) {
      <p class="petit" [class.alerte]="poses() > c">{{ poses() }} cr. choisis sur {{ c }}</p>
      <div class="barre" [class.trop]="poses() > c" aria-hidden="true"><span [style.width.%]="(100 * poses()) / c"></span></div>
    } @else {
      <p class="petit secondaire">Crédits : Non disponible</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .barre {
      height: var(--e2);
      margin-top: var(--e1);
      overflow: hidden;
      border-radius: var(--e2);
      background: var(--ligne);
    }

    span {
      display: block;
      height: 100%;
      max-width: 100%;
      background: var(--primaire);
      transition: width var(--d-moyen) var(--entree);
    }

    .trop span {
      background: var(--alerte);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Jauge {
  readonly poses = input.required<number>();
  readonly credits = input.required<number | null>();
}
