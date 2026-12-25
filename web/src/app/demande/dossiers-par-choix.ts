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

    ol {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
    }

    li {
      position: relative;
    }

    li:not(:last-child)::after {
      content: '';
      position: absolute;
      z-index: 1;
      left: calc(50% + 0.75rem);
      top: 0.625rem;
      width: calc(100% - 1.5rem);
      height: 0.25rem;
      background:
        linear-gradient(var(--echange), var(--echange)) left / 0 100% no-repeat,
        color-mix(in srgb, var(--echange) 28%, var(--fond));
      transition: background-size var(--d-trace) var(--course);
    }

    .prise::after {
      background-size: 100% 100%, auto;
    }

    .case {
      display: grid;
      justify-items: center;
      align-content: start;
      width: 100%;
      height: 100%;
      padding: 0 var(--e2) var(--e2);
      border: 0;
      background: none;
      color: inherit;
      text-align: center;
    }

    button {
      cursor: pointer;
    }

    .rond {
      position: relative;
      z-index: 2;
      display: grid;
      place-items: center;
      width: var(--e5);
      height: var(--e5);
      margin-bottom: var(--e2);
      border: 3px solid var(--echange);
      border-radius: 50%;
      outline: var(--e1) solid transparent;
      background: var(--surface);
      transition:
        background var(--d-court) var(--entree),
        outline-color var(--d-moyen) var(--entree),
        scale var(--d-ressort) var(--ressort);
    }

    div .rond {
      border: 1px solid var(--contour);
      color: var(--secondaire);
    }

    .prete {
      background: var(--echange);
      color: var(--surface);
      animation: pose var(--d-ressort) var(--ressort);
    }

    button:hover .rond,
    [aria-current] .rond {
      outline-color: color-mix(in srgb, var(--echange) 26%, transparent);
      scale: 1.15;
    }

    .nom {
      max-width: 100%;
      overflow-wrap: anywhere;
    }

    [aria-current] .nom {
      font-weight: 700;
      text-decoration: underline var(--echange) 3px;
      text-underline-offset: 0.3em;
    }

    /* Trois noms longs ne tiennent pas côte à côte sur un téléphone ; le titre du contrat dit celui qui est ouvert. */
    @media (max-width: 47.99em) {
      :host(.detail) {
        display: none;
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
