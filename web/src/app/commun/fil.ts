import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';

/** Passe d'une université à l'autre, quand il y en a plusieurs. Le reste se change par les étapes de l'en-tête. */
@Component({
  selector: 'app-fil',
  imports: [RouterLink],
  template: `
    @if (universites().length > 1) {
      <nav aria-label="Tes universités">
        <ol>
          @for (u of universites(); track u.id) {
            <li>
              <a
                [routerLink]="u.vers"
                [queryParams]="u.params"
                [attr.aria-current]="u.id === parcours.universite() ? 'true' : null"
                (click)="parcours.choisirUniversite(u.id)"
                >{{ u.texte }}</a
              >
            </li>
          }
        </ol>
      </nav>
    }
  `,
  styles: `
    /* Sans choix, rien au-dessus du titre : il reste au milieu de sa bannière. */
    :host(.sans-choix) {
      display: none;
    }

    ol {
      display: flex;
      column-gap: var(--e5);
      font-size: var(--t-petit);
    }

    li {
      display: flex;
      align-items: center;
      gap: var(--e2);
    }

    a {
      overflow: hidden;
      color: var(--sur-etape);
      line-height: var(--cible);
      text-decoration: none;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Sur téléphone, une seule ligne : le dernier choix se raccourcit d'abord, sans devenir impossible à toucher. */
    li {
      min-width: calc(var(--cible) + var(--e4));
    }

    li:last-child {
      flex-shrink: 100;
      min-width: 4.5rem;
    }

    a[aria-current] {
      font-weight: 700;
      text-decoration: underline 3px;
      text-underline-offset: 0.5em;
    }

    li {
      flex-shrink: 1;
    }

    @media (min-width: 48em) {
      ol {
        flex-wrap: wrap;
        font-size: var(--t-corps);
      }
    }
  `,
  host: { class: 'ecran-seulement', '[class.sans-choix]': 'universites().length < 2' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fil {
  private readonly guide = inject(GuideService);
  protected readonly parcours = inject(ParcoursService);
  private readonly routeur = inject(Router);
  private readonly url = toSignal(this.routeur.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), { initialValue: this.routeur.url });

  protected readonly universites = computed(() => {
    const tous = this.guide.universites();
    return tous.map(({ id, rang, nom }) => ({
      id,
      texte: `${rang ? `${rang} : ` : ''}${nom}`,
      ...this.guide.versChoix(id, this.url()),
    }));
  });
}
