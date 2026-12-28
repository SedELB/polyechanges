import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PREPARER, QUI_DECIDE, type Source } from '@shared/mvp';
import { CompteService } from '../compte/compte';
import { Logo } from './logo';
import { MOVEON_REPERTOIRE, SourceLien } from './source';

/** Le répertoire des universités, sur MoveON. */
const REPERTOIRE: Source = { url: MOVEON_REPERTOIRE, consulteLe: PREPARER.consulteLe };

/** Bas de page : ce qui n'est pas une étape, les pages officielles de Poly, et qui a le dernier mot. */
@Component({
  selector: 'app-pied',
  imports: [Logo, RouterLink, SourceLien],
  template: `
    <footer>
      <div class="page">
        <div class="marque">
          <p class="nom"><app-logo />Polyéchanges</p>
          <p>Trouve quels cours faire en échange, à partir de ta grille de Poly.</p>
        </div>
        <nav aria-labelledby="pied-chercher">
          <h2 id="pied-chercher">Chercher</h2>
          <ul>
            <li><a routerLink="/equivalences">Équivalences par cours</a></li>
            <li><a routerLink="/comparer">Comparer des universités</a></li>
          </ul>
        </nav>
        <nav aria-labelledby="pied-toi">
          <h2 id="pied-toi">Tes données</h2>
          <ul>
            <li><a routerLink="/moi">Mes informations</a></li>
            @if (compte.possible) {
              @if (compte.ouvert()) {
                <li><a routerLink="/demandes">Mes demandes</a></li>
              }
              <li><a routerLink="/confidentialite">Ce qui est gardé</a></li>
            }
          </ul>
        </nav>
        <nav aria-labelledby="pied-poly">
          <h2 id="pied-poly">Sur le site de Poly</h2>
          <ul>
            <li><app-source [source]="preparer" libelle="Préparer sa demande" /></li>
            <li><app-source [source]="repertoire" libelle="Universités partenaires" /></li>
            <li><app-source [source]="revenir" libelle="Revenir d’échange" /></li>
          </ul>
        </nav>
        <p class="mention">
          Projet étudiant, sans lien officiel avec Polytechnique Montréal. Les équivalences sont des estimations&nbsp;: Poly a le dernier mot.
        </p>
      </div>
    </footer>
  `,
  styles: `
    /* Les couleurs du bas de page valent dans les deux thèmes ; les liens de source les suivent. */
    footer {
      --encre: var(--sur-pied);
      --secondaire: var(--pied-secondaire);
      --lien: var(--sur-pied);
      --soulignement: none;

      background: var(--pied);
      color: var(--encre);
    }

    /* Les quatre bandes, comme au bas des pages de Poly. */
    footer::before {
      content: '';
      display: block;
      height: var(--e2);
      background: linear-gradient(
        90deg,
        var(--teinte-1) 25%,
        var(--teinte-2) 25% 50%,
        var(--teinte-3) 50% 75%,
        var(--teinte-4) 75%
      );
    }

    .page {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--e6) var(--e5);
      padding-block: var(--e6);
    }

    .marque,
    .mention {
      grid-column: 1 / -1;
    }

    .marque {
      display: grid;
      gap: var(--e2);
      align-content: start;
    }

    .marque p:last-child {
      max-width: 32ch;
      color: var(--secondaire);
    }

    .nom {
      display: flex;
      align-items: center;
      gap: var(--e3);
      font-size: var(--t-titre-2);
      font-stretch: var(--etroite);
      font-weight: var(--gras-titre);
      line-height: 1;
    }

    app-logo {
      width: var(--e8);
      height: var(--e8);
    }

    h2 {
      font-size: var(--t-sous-titre);
    }

    li {
      display: flex;
      align-items: center;
      min-height: var(--cible);
    }

    a,
    app-source {
      color: var(--encre);
      font-size: var(--t-corps);
      text-decoration: none;
    }

    a:hover {
      text-decoration: underline;
    }

    .mention {
      max-width: none;
      padding-top: var(--e4);
      border-top: 1px solid color-mix(in srgb, var(--encre) 25%, transparent);
      color: var(--secondaire);
      font-size: var(--t-petit);
    }

    @media (min-width: 64em) {
      .page {
        grid-template-columns: 2fr repeat(3, minmax(0, 1fr));
        padding-top: var(--e7);
      }

      .marque {
        grid-column: auto;
      }
    }
  `,
  host: { class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pied {
  protected readonly compte = inject(CompteService);
  protected readonly preparer = PREPARER;
  protected readonly revenir = QUI_DECIDE.source;
  protected readonly repertoire = REPERTOIRE;
}
