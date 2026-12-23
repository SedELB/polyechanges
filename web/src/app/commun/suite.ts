import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Barre du bas de chaque étape : où tu en es (contenu projeté ; `cote` se met à droite) et la seule action principale de
 * l'écran, un lien (`vers`) ou un bouton (`action`). Avec un libellé seul, le bouton est éteint : l'étape n'est pas finie et le contenu dit ce qu'il manque.
 */
@Component({
  selector: 'app-suite',
  imports: [RouterLink],
  template: `
    <div class="page">
      <div class="etat"><ng-content /></div>
      <ng-content select="[cote]" />
      @if (vers(); as v) {
        <a class="bouton principal" [routerLink]="v">{{ libelle() }}</a>
      } @else if (agit()) {
        <button type="button" class="bouton principal" (click)="action.emit()">{{ libelle() }}</button>
      } @else if (libelle()) {
        <button type="button" class="bouton principal" disabled>{{ libelle() }}</button>
      }
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      /* 1 px sous le bord de la barre d'étapes : rien ne passe entre les deux. */
      bottom: max(0px, calc(var(--h-barre) + env(safe-area-inset-bottom) - 1px));
      z-index: 15;
      display: block;
      border-top: 1px solid var(--ligne);
      background: var(--surface);
    }

    .page {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--e3);
      min-height: var(--e8);
      padding-block: var(--e2);
    }

    .etat {
      flex: 1;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      min-width: 0;
      overflow: hidden;
      line-height: 1.3;
    }

    .bouton {
      flex: none;
    }

    .bouton:disabled {
      border: 1px dashed var(--contour);
      background: none;
      color: var(--secondaire);
      cursor: default;
    }

    @media (max-width: 47.99em) {
      .bouton {
        padding-inline: var(--e4);
      }
    }
  `,
  host: { class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Suite {
  readonly vers = input<string | null>(null);
  readonly libelle = input('');
  /** `true` : un bouton qui émet `action`, à la place d'un lien. */
  readonly agit = input(false);
  readonly action = output<void>();
}
