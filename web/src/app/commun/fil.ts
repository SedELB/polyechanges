import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';

/** Fil d'Ariane : tes choix en clair, chacun mène à l'étape où le changer. Avec plusieurs universités, il passe de l'une à l'autre. */
@Component({
  selector: 'app-fil',
  imports: [RouterLink],
  template: `
    @if (choix().length > 0) {
      <nav aria-label="Tes choix">
        <ol [class.plusieurs]="universites().length > 1">
          @for (c of choix(); track c.texte) {
            <li class="grille">
              <a [routerLink]="c.vers">{{ c.texte }}</a>
            </li>
          }
          @for (u of universites(); track u.id) {
            <li>
              <a
                [routerLink]="u.vers"
                [queryParams]="u.params"
                [attr.aria-current]="universites().length > 1 && u.id === parcours.universite() ? 'true' : null"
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
    /* Sans choix, le titre garde la même distance de l'en-tête. */
    :host(.sans-choix) {
      display: block;
      height: var(--e4);
    }

    ol {
      display: flex;
      column-gap: var(--e2);
      font-size: var(--t-petit);
    }

    li {
      display: flex;
      align-items: center;
      gap: var(--e2);
    }

    li + li::before {
      content: '';
      flex: none;
      width: 0.375rem;
      height: 0.375rem;
      border: solid var(--contour);
      border-width: 1.5px 1.5px 0 0;
      transform: rotate(45deg);
    }

    a {
      overflow: hidden;
      line-height: var(--cible);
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
      color: var(--encre);
      font-weight: 700;
      text-decoration-color: var(--echange);
      text-decoration-thickness: 3px;
    }

    /* Avec plusieurs universités, un téléphone ne montre qu'elles : la grille ne change plus. */
    @media (max-width: 47.99em) {
      .plusieurs .grille {
        display: none;
      }

      .plusieurs li:nth-child(1 of :not(.grille))::before {
        content: none;
      }

      .plusieurs li {
        flex-shrink: 1;
      }
    }

    @media (min-width: 48em) {
      ol {
        flex-wrap: wrap;
        font-size: var(--t-corps);
      }
    }
  `,
  host: { class: 'ecran-seulement', '[class.sans-choix]': 'choix().length === 0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fil {
  private readonly dossier = inject(DossierService);
  private readonly guide = inject(GuideService);
  protected readonly parcours = inject(ParcoursService);
  private readonly routeur = inject(Router);
  private readonly url = toSignal(this.routeur.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), { initialValue: this.routeur.url });

  protected readonly choix = computed(() => {
    const p = this.dossier.programme();
    const c = this.dossier.cohorte();
    const k = this.dossier.concentration();
    return [p && { texte: p.nom, vers: '/profil' }, c && k && { texte: `${c.id}, ${k.nom}`, vers: '/profil' }].filter((x) => !!x);
  });

  /** Tes universités en ordre, et celle qui est ouverte même si ce n'est pas un choix. */
  protected readonly universites = computed(() => {
    const ouverte = this.parcours.universite();
    const ids = this.guide.choix();
    const tous = ouverte && !ids.includes(ouverte) ? [...ids, ouverte] : ids;
    return tous.flatMap((id) => {
      const u = this.dossier.universites().find((x) => x.id === id);
      if (!u) return [];
      const rang = this.guide.rang(id);
      return [{ id, texte: tous.length > 1 ? `${rang ? `${rang} : ` : ''}${u.nom}` : `${u.nom}, ${nomPays(u.pays)}`, ...this.guide.versChoix(id, this.url()) }];
    });
  });
}
