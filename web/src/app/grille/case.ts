import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Bulle } from '../commun/bulle';
import type { Emplacement } from './auChoix';
import { titreSection } from './disposition';

/** Un emplacement vide de la grille : ce qu'on y met, et le bouton qui ouvre ses cours. */
@Component({
  selector: 'app-case',
  imports: [Bulle],
  template: `
    @let p = place();
    <button
      type="button"
      [class.ouverte]="ouverte()"
      [attr.data-case]="p.id"
      [attr.aria-expanded]="ouverte()"
      [appBulle]="p.section.libelle"
      (click)="ouvrir.emit(p.id)"
    >
      @if (parmi(); as sigles) {
        <span class="titre parmi">
          @for (s of sigles; track s) {
            <span>{{ s }}&ngsp;</span>
          }
        </span>
        <span class="titre compte">{{ sigles.length }} cours au choix</span>
      } @else {
        <span class="titre">{{ titre() }}</span>
      }
      <span class="bas">
        <span>{{ p.credits === null ? 'Crédits : Non disponible' : p.credits + ' cr.' }}</span>
        <span class="action">{{ autre() ? 'Autre orientation' : 'Choisir' }}</span>
      </span>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }

    button {
      display: grid;
      align-content: space-between;
      width: 100%;
      height: 100%;
      padding: var(--e1) var(--e3);
      border: 1px dashed var(--contour);
      border-radius: var(--r-bloc);
      background: var(--fond);
      color: var(--secondaire);
      font-size: var(--t-petit);
      line-height: var(--interligne-titre);
      text-align: left;
      cursor: pointer;
      transition: border-color var(--d-court) var(--entree);
    }

    button:hover {
      border-color: var(--primaire);
    }

    .ouverte {
      border-style: solid;
      border-color: var(--primaire);
      box-shadow: inset 0 0 0 1px var(--primaire);
    }

    .titre {
      overflow: hidden;
      color: var(--encre);
      font-weight: 600;
    }

    /* Les sigles deux par deux ; sur une rangée basse, leur nombre. */
    .parmi {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      font-stretch: var(--etroite);
    }

    .compte,
    :host(.une) .parmi {
      display: none;
    }

    :host(.une) .compte {
      display: block;
    }

    /* Rangées basses : une seule ligne de titre. */
    :host(.une) .titre {
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .bas {
      display: flex;
      justify-content: space-between;
      gap: var(--e2);
    }

    @media (max-width: 47.99em) {
      button {
        min-height: var(--cible);
      }
    }

    .action {
      color: var(--lien);
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaseARemplir {
  readonly place = input.required<Emplacement>();
  readonly ouverte = input(false);
  /** Une autre orientation est commencée : cette case ne sert pas. */
  readonly autre = input(false);
  /** Les cours entre lesquels Poly laisse le choix, quand ils tiennent dans la case. */
  readonly parmi = input<readonly string[] | null>(null);
  readonly ouvrir = output<string>();

  protected readonly titre = computed(() => titreSection(this.place().section));
}
