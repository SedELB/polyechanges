import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Icone } from '../commun/icone';
import type { DossierDeChoix } from './dossiers';

/** Un dossier par choix, sur une même ligne et dans l'ordre : celui qui est ouvert, ceux qui sont finis, et ceux qui attendent. */
@Component({
  selector: 'app-dossiers',
  imports: [Icone, NgTemplateOutlet],
  template: `
    <nav aria-label="Tes dossiers, un par choix">
      <ol>
        @for (d of dossiers(); track d.id) {
          <li [class.prise]="d.complet">
            @if (d.apres && d.id !== ouvert()) {
              <div class="case">
                <ng-container [ngTemplateOutlet]="contenu" [ngTemplateOutletContext]="{ $implicit: d }" />
              </div>
            } @else {
              <button type="button" class="case" [attr.aria-current]="d.id === ouvert() ? 'true' : null" (click)="ouvrir.emit(d)">
                <ng-container [ngTemplateOutlet]="contenu" [ngTemplateOutletContext]="{ $implicit: d }" />
              </button>
            }
          </li>
        }
      </ol>
    </nav>
    <ng-template #contenu let-d>
      <span class="rond" [class.prete]="d.complet">
        @if (d.complet) {
          <app-icone nom="valide" [taille]="16" />
        } @else if (d.apres && d.id !== ouvert()) {
          <app-icone nom="cadenas" [taille]="16" />
        }
      </span>
      <span class="petit secondaire">{{ d.choix }}</span>
      <span class="nom">{{ d.nom }}</span>
      <span class="petit" [class.succes]="d.complet" [class.secondaire]="!d.complet">{{
        d.complet ? 'Complet' : d.apres && d.id !== ouvert() ? 'Après le ' + d.apres : d.pretes + ' sur ' + d.pieces.length
      }}</span>
    </ng-template>
  `,
  styles: `
    nav {
      margin-bottom: var(--e5);
    }

    /* Les mêmes cartes que les trois choix d'université. */
    ol {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: var(--e2);
      max-width: 60rem;
    }

    li {
      max-width: none;
    }

    .case {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 0 var(--e3);
      width: 100%;
      min-height: var(--e8);
      padding: var(--e2) var(--e3);
      border: 1px solid transparent;
      border-radius: var(--r-controle);
      background: var(--surface);
      color: inherit;
      line-height: 1.25;
      text-align: left;
      transition: background var(--d-court) var(--entree);
    }

    div.case {
      border: 1px dashed var(--contour);
      background: none;
    }

    button {
      cursor: pointer;
    }

    button:hover {
      background: color-mix(in srgb, var(--encre) 9%, var(--surface));
    }

    [aria-current] {
      --secondaire: currentcolor;
      --succes: currentcolor;

      background: var(--encre);
      color: var(--fond);
    }

    [aria-current]:hover {
      background: var(--encre);
    }

    .case > .secondaire:nth-child(2) {
      grid-area: 1 / 2;
    }

    .nom {
      grid-area: 2 / 2;
      overflow: hidden;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .case > :last-child {
      grid-area: 1 / 3 / span 2;
    }

    .rond {
      grid-row: 1 / span 2;
      display: grid;
      place-items: center;
      width: var(--e5);
      height: var(--e5);
      border: 2px solid var(--echange);
      border-radius: 50%;
      background: var(--fond);
    }

    div .rond {
      border: 0;
      background: none;
      color: var(--secondaire);
    }

    .prete {
      background: var(--echange);
      color: var(--surface);
      animation: pose var(--d-ressort) var(--ressort);
    }

    /* Trois noms longs ne tiennent pas côte à côte sur un téléphone ; le titre du contrat dit celui qui est ouvert. */
    @media (max-width: 47.99em) {
      :host(.detail) {
        display: none;
      }

      .case {
        grid-template-columns: auto minmax(0, 1fr);
      }

      .case > :last-child {
        grid-area: 2 / 2;
      }

      .nom {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DossiersParChoix {
  readonly dossiers = input.required<readonly DossierDeChoix[]>();
  /** L'université dont le dossier est à l'écran. */
  readonly ouvert = input.required<string>();
  readonly ouvrir = output<DossierDeChoix>();
}
