import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Bulle } from '../commun/bulle';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { MAX_CHOIX } from '../compte/modele';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService, RANGS } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';

/** Les trois choix que Poly demande, en ordre : trois places, remplies ou non. On voit d'un coup où l'on en est. */
@Component({
  selector: 'app-mes-choix',
  imports: [Bulle, Icone, RouterLink],
  template: `
    <nav [attr.aria-label]="passer() ? 'Tes universités' : null" [attr.role]="passer() ? null : 'group'">
    <ol aria-label="Tes trois choix, en ordre de préférence">
      @for (p of places(); track p.cle) {
        <li [class.prise]="p.u" [class.ici]="p.ici">
          <span class="rang">{{ p.rang }}</span>
          @if (p.u; as u) {
            <a
              [routerLink]="p.vers.vers"
              [queryParams]="p.vers.params"
              [queryParamsHandling]="passer() ? '' : 'merge'"
              [attr.aria-current]="passer() && p.ici ? 'true' : null"
              (click)="passer() && parcours.choisirUniversite(u.id)"
              ><strong>{{ u.nom }}</strong
              ><span class="petit">{{ passer() ? credits(u.id) : nomPays(u.pays) }}</span></a
            >
            @if (!passer() && guide.modifiable()) {
              @if ($index > 0) {
                <button type="button" [appBulle]="'Passer avant'" [attr.aria-label]="'Passer avant : ' + u.nom" (click)="avancer(u.id, u.nom)">
                  <app-icone nom="gauche" [taille]="16" />
                </button>
              }
              <button type="button" [appBulle]="'Retirer'" [attr.aria-label]="'Retirer de mes choix : ' + u.nom" (click)="retirer(u.id, u.nom)">
                <app-icone nom="fermer" [taille]="16" />
              </button>
            }
          } @else if (passer() && guide.modifiable()) {
            <a routerLink="/universite" [queryParams]="{ choix: $index + 1 }"><span class="petit">À choisir</span></a>
          } @else {
            <span class="vide-place">{{ p.ici ? 'À choisir maintenant' : 'Ensuite' }}</span>
          }
          @if (p.ici) {
            <!-- On en est là : l'avion du logo plane au bout de la carte. -->
            <svg class="avion" viewBox="16 0 37 35" aria-hidden="true">
              <path d="M17 15L52 1L28 21Z" />
              <path class="pli" d="M52 1L28 21L27 34Z" />
              <path d="M52 1L33 23L46 32Z" />
            </svg>
          }
        </li>
      }
    </ol>
    </nav>
  `,
  styles: `
    :host {
      display: block;
      flex: 1 1 100%;
      min-width: 0;
      max-width: 52rem;
    }

    ol {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--e2);
    }

    li {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--e2);
      max-width: none;
      min-width: 0;
      min-height: var(--e8);
      padding: var(--e2) var(--e2) var(--e2) var(--e3);
      border: 1px dashed var(--sur-etape);
      border-radius: var(--r-controle);
      color: var(--sur-etape);
      line-height: 1.25;
    }

    .prise {
      border: 1px solid transparent;
      background: var(--fond);
      color: var(--encre);
      animation: pose var(--d-ressort) var(--ressort);
    }

    /* Là où l'on est : la place à remplir, ou l'université ouverte. La seule carte noire, et la seule qui bouge. */
    li.ici {
      border: 1px solid transparent;
      background: var(--encre);
      color: var(--fond);
    }

    .ici::after {
      content: '';
      position: absolute;
      inset: -1px;
      border: 2px solid var(--encre);
      border-radius: inherit;
      pointer-events: none;
      animation: appel var(--d-train) var(--entree) infinite;
    }

    @keyframes appel {
      from {
        opacity: 0.8;
        transform: none;
      }

      70%,
      to {
        opacity: 0;
        transform: scale(1.06, 1.24);
      }
    }

    .avion {
      flex: none;
      width: var(--e5);
      height: var(--e5);
      margin-left: auto;
      fill: currentcolor;
      animation: plane var(--d-train) var(--course) infinite alternate;
    }

    .pli {
      opacity: 0.55;
    }

    @keyframes plane {
      from {
        translate: calc(-1 * var(--e1)) var(--e1);
        rotate: 6deg;
      }

      to {
        translate: var(--e1) calc(-1 * var(--e1));
        rotate: -6deg;
      }
    }

    .ici button {
      color: inherit;
    }

    li:not(.prise, .ici) {
      opacity: 0.75;
    }

    .rang {
      flex: none;
      font-size: var(--t-sous-titre);
      font-stretch: var(--etroite);
      font-weight: var(--gras-titre);
    }

    a {
      flex: 1;
      display: grid;
      min-width: 0;
      color: inherit;
      text-decoration: none;
    }

    a:hover strong {
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    a > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .vide-place {
      font-size: var(--t-petit);
      font-weight: 600;
    }

    button {
      flex: none;
      display: grid;
      place-items: center;
      width: var(--e6);
      height: var(--e6);
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--secondaire);
      cursor: pointer;
    }

    button:hover {
      background: color-mix(in srgb, var(--encre) 8%, transparent);
      color: var(--encre);
    }

    @media (max-width: 47.99em) {
      li {
        align-content: start;
        flex-wrap: wrap;
        gap: 0;
        padding: var(--e2);
        color: var(--encre);
        border-color: var(--contour);
      }

      .prise {
        border-color: transparent;
        background: var(--surface);
      }

      .avion {
        display: none;
      }

      a,
      .vide-place {
        flex-basis: 100%;
        min-height: var(--cible);
      }

      /* Au doigt, on retire et on déplace depuis la fiche et le bilan. */
      button,
      :host(:not(.passe)) a .petit {
        display: none;
      }
    }

    @media (min-width: 80em) {
      :host {
        flex: 1 1 0;
      }
    }
  `,
  host: { '[class.passe]': 'passer()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesChoix {
  /** Aux étapes qui parlent d'une université à la fois : une carte passe à la sienne, au lieu de gérer la liste. */
  readonly passer = input(false);

  protected readonly guide = inject(GuideService);
  protected readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly url = toSignal(this.routeur.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), { initialValue: this.routeur.url });
  protected readonly nomPays = nomPays;

  protected readonly places = computed(() => {
    const choisies = this.guide.universites().filter((u) => u.rang !== null);
    return Array.from({ length: MAX_CHOIX }, (_, i) => {
      const u = choisies[i] ?? null;
      return {
        cle: u?.id ?? `place ${i}`,
        rang: RANGS[i],
        u,
        vers: u && this.passer() ? this.guide.versChoix(u.id, this.url()) : { vers: '/universite', params: { fiche: u?.id ?? '' } },
        ici: this.passer() ? u !== null && u.id === this.parcours.universite() : i === choisies.length,
      };
    });
  });

  /** « 12 crédits », ou ce qu'il en manque. */
  protected credits(id: string): string {
    const manque = this.guide.manqueDe(id);
    return manque > 0 ? `il manque ${manque} crédits` : `${this.dossier.creditsDe(id)} crédits`;
  }

  protected avancer(id: string, nom: string): void {
    const annuler = this.guide.avancer(id);
    this.messages.dire(`${nom} : ${this.guide.rang(id)} choix`, annuler);
  }

  protected retirer(id: string, nom: string): void {
    this.messages.dire(`${nom} retirée`, this.guide.retirer(id));
  }
}
