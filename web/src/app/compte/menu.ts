import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icone } from '../commun/icone';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { MouvementService } from '../mouvement/mouvement';
import { ThemeService } from '../theme/theme';
import { VoyageService } from '../voyage/voyage';
import { CompteService } from './compte';
import { Etudes } from './etudes';
import { IdentiteService } from './identite';
import { Rond } from './rond';

/** En haut à droite : qui tu es, où tu en es, et tes réglages. Le panneau est un `popover` : Échap et clic à côté le ferment. */
@Component({
  selector: 'app-menu-profil',
  imports: [Etudes, Icone, Rond, RouterLink],
  template: `
    <button type="button" class="bouton declencheur" popovertarget="menu-profil" aria-haspopup="dialog">
      <app-rond /><span class="nom">{{ identite.prenom() || 'Mon profil' }}</span>
    </button>
    <div #panneau popover id="menu-profil" class="panneau" role="dialog" aria-label="Mon profil" (toggle)="ouvre($event)" (click)="clic($event)">
      <div class="qui">
        <app-rond [grand]="true" />
        <p>
          <strong>{{ identite.nomComplet() || 'Mon profil' }}</strong>
          <span class="petit secondaire">{{ compte.ouvert() ? compte.courriel() : 'Gardé dans ce navigateur' }}</span>
        </p>
      </div>
      <dl app-etudes></dl>
      <ul>
        <li>
          <a routerLink="/moi"><app-icone nom="profil" [taille]="20" />Personnaliser mon profil</a>
        </li>
        <li>
          <a routerLink="/profil"><app-icone nom="grille" [taille]="20" />{{ dossier.programme() ? 'Changer de programme' : 'Choisir mon programme' }}</a>
        </li>
        <li>
          <button type="button" (click)="voyage.ouvert.set(true)"><app-icone nom="trajet" [taille]="20" />Mon trajet</button>
        </li>
        @if (compte.ouvert()) {
          <li>
            <a routerLink="/demandes"><app-icone nom="dossier" [taille]="20" />Mes demandes</a>
          </li>
        }
        <li>
          <button type="button" class="theme" (click)="theme.basculer()">
            <app-icone [nom]="theme.theme() === 'sombre' ? 'soleil' : 'lune'" [taille]="20" />{{ theme.theme() === 'sombre' ? 'Thème clair' : 'Thème sombre' }}
          </button>
        </li>
        <li>
          <button type="button" class="theme" (click)="mouvement.choisir(mouvement.reduit())">
            <app-icone nom="mouvement" [taille]="20" />{{ mouvement.reduit() ? 'Activer les animations' : 'Couper les animations' }}
          </button>
        </li>
      </ul>
      <ul>
        @if (dossier.programme()) {
          <li>
            <button type="button" (click)="guide.quitter()"><app-icone nom="valide" [taille]="20" />Enregistrer et quitter</button>
          </li>
        }
        @if (compte.ouvert()) {
          <li>
            <a routerLink="/moi" [queryParams]="{ sortie: 1 }"><app-icone nom="sortie" [taille]="20" />Se déconnecter</a>
          </li>
        } @else if (compte.possible) {
          <li>
            <a routerLink="/connexion"><app-icone nom="droite" [taille]="20" />Se connecter</a>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    :host {
      flex: none;
    }

    .declencheur {
      padding-inline: var(--e1) var(--e4);
      font-weight: 600;
      white-space: nowrap;
      anchor-name: --menu-profil;
    }

    .nom {
      max-width: 9rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Le rond seul tant que les six étapes prennent la place ; le nom reste lu. */
    @media not all and (min-width: 80em) {
      .declencheur {
        width: var(--cible);
        padding: 0;
        border-radius: 50%;
      }

      .nom {
        position: absolute;
        width: 1px;
        height: 1px;
        clip-path: inset(50%);
      }
    }

    .panneau {
      width: min(20rem, calc(100vw - 2 * var(--e4)));
      max-height: calc(100dvh - var(--h-tete) - var(--e6));
      margin: auto;
      padding: var(--e4);
      overflow-y: auto;
      box-shadow: var(--o-dessus);
    }

    .panneau:popover-open {
      display: grid;
      gap: var(--e4);
    }

    .panneau:popover-open > * {
      animation: monte var(--d-long) var(--arrivee) backwards;
    }

    .panneau:popover-open > :nth-child(2) {
      animation-delay: calc(2 * var(--pas));
    }

    .panneau:popover-open > :nth-child(3) {
      animation-delay: calc(4 * var(--pas));
    }

    .panneau:popover-open > :nth-child(4) {
      animation-delay: calc(6 * var(--pas));
    }

    @supports (position-area: bottom) {
      .panneau {
        inset: auto;
        margin: var(--e2) 0;
        position-anchor: --menu-profil;
        position-area: bottom span-left;
      }
    }

    .qui {
      display: flex;
      align-items: center;
      gap: var(--e3);
    }

    .qui p {
      display: grid;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    ul {
      display: grid;
      gap: var(--e1);
      padding-top: var(--e3);
      border-top: 1px solid var(--bord-panneau);
    }

    li a,
    li button {
      display: flex;
      align-items: center;
      gap: var(--e3);
      width: 100%;
      min-height: var(--cible);
      padding: var(--e1) var(--e3);
      border: 0;
      border-radius: var(--e3);
      background: none;
      color: var(--encre);
      text-align: start;
      text-decoration: none;
      cursor: pointer;
      transition: background var(--d-court) var(--entree);
    }

    li a:hover,
    li button:hover {
      background: color-mix(in srgb, var(--primaire) 14%, var(--panneau));
    }

    li app-icone {
      color: var(--primaire);
      transition: translate var(--d-long) var(--ressort-doux);
    }

    li :is(a, button):hover app-icone {
      translate: var(--e1) 0;
    }

    .declencheur app-rond {
      transition: scale var(--d-ressort) var(--ressort);
    }

    .declencheur:hover app-rond {
      scale: 1.08;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuProfil {
  protected readonly compte = inject(CompteService);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);
  protected readonly voyage = inject(VoyageService);
  protected readonly identite = inject(IdentiteService);
  protected readonly theme = inject(ThemeService);
  protected readonly mouvement = inject(MouvementService);
  private readonly panneau = viewChild.required<ElementRef<HTMLElement>>('panneau');

  /** Les noms des universités ne se téléchargent que si le menu les montre. */
  protected ouvre(e: Event): void {
    if ((e as ToggleEvent).newState === 'open' && this.guide.choix().length > 0) this.dossier.demanderUniversites();
  }

  /** Un geste fait ferme le menu, sauf le thème : on veut voir l'effet, et pouvoir revenir. */
  protected clic(e: Event): void {
    const geste = (e.target as Element).closest('a, button');
    if (geste && !geste.classList.contains('theme')) this.panneau().nativeElement.hidePopover?.();
  }
}
