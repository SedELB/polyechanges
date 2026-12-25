import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icone } from '../commun/icone';

/** Où en est le contrat d'un choix. */
export interface EtatContrat {
  /** L'université. */
  id: string;
  nom: string;
  /** « 2e choix ». */
  choix: string;
  ouvert: boolean;
  pret: boolean;
  etat: string;
}

/** Un contrat par choix, sur une même ligne : on voit lequel est ouvert et ceux qui restent. */
@Component({
  selector: 'app-contrats',
  imports: [Icone],
  template: `
    <nav aria-labelledby="titre-contrats">
      <p id="titre-contrats">Un contrat par choix. Prêts : <strong>{{ prets() }} sur {{ contrats().length }}</strong></p>
      <ol>
        @for (c of contrats(); track c.id) {
          <li [class.prise]="c.pret">
            <button type="button" [attr.aria-current]="c.ouvert ? 'true' : null" (click)="ouvrir.emit(c.id)">
              <span class="rond" [class.prete]="c.pret">
                @if (c.pret) {
                  <app-icone nom="valide" [taille]="16" />
                }
              </span>
              <span class="petit secondaire">{{ c.choix }}</span>
              <span class="nom">{{ c.nom }}</span>
              <span class="petit" [class.succes]="c.pret" [class.secondaire]="!c.pret">{{ c.etat }}</span>
            </button>
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    nav {
      display: grid;
      gap: var(--e3);
      margin-bottom: var(--e4);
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

    button {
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
export class ContratsParChoix {
  readonly contrats = input.required<readonly EtatContrat[]>();
  /** L'université dont on veut le contrat. */
  readonly ouvrir = output<string>();
  protected readonly prets = computed(() => this.contrats().filter((c) => c.pret).length);
}
