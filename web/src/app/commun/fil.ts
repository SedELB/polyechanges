import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DossierService, nomPays } from '../parcours/dossier';

/** Fil d'Ariane : tes choix en clair, chacun mène à l'étape où le changer. */
@Component({
  selector: 'app-fil',
  imports: [RouterLink],
  template: `
    @if (choix().length > 0) {
      <nav aria-label="Tes choix">
        <ol>
          @for (c of choix(); track c.texte) {
            <li>
              <a [routerLink]="c.vers">{{ c.texte }}</a>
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

  protected readonly choix = computed(() => {
    const { programme, cohorte, concentration, universite } = this.dossier;
    const p = programme();
    const c = cohorte();
    const k = concentration();
    const u = universite();
    return [
      p && { texte: p.nom, vers: '/profil' },
      c && k && { texte: `${c.id}, ${k.nom}`, vers: '/profil' },
      u && { texte: `${u.nom}, ${nomPays(u.pays)}`, vers: '/universite' },
    ].filter((x) => !!x);
  });
}
