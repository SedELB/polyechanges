import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icone } from '../commun/icone';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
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
      <app-rond /><span class="nom">{{ identite.prenom() || 'Mon profil' }}</span><span class="chevron" aria-hidden="true"></span>
    </button>
    <div #panneau popover id="menu-profil" class="panneau" role="dialog" aria-label="Mon profil" (toggle)="ouvre($event)" (click)="clic($event)">
      <div class="qui">
        <app-rond [grand]="true" />
        <p>
          <strong>{{ identite.nomComplet() || 'Mon profil' }}</strong>
          <span class="petit secondaire">{{ compte.ouvert() ? compte.courriel() : 'Gardé dans ce navigateur' }}</span>
        </p>
      </div>
      @if (dossier.programme()) {
        <dl app-etudes></dl>
      }
      <ul>
        <li>
          <a routerLink="/equivalences"><app-icone nom="cours" [taille]="20" />Équivalences</a>
        </li>
        @if (guide.entame()) {
          <li>
            <button type="button" (click)="voyage.ouvert.set(true)"><app-icone nom="trajet" [taille]="20" />Mon trajet</button>
          </li>
        }
      </ul>
      <ul>
        <li>
          <a routerLink="/moi"><app-icone nom="profil" [taille]="20" />Mes informations</a>
        </li>
        @if (compte.ouvert()) {
          <li>
            <a routerLink="/demandes"><app-icone nom="dossier" [taille]="20" />Mes demandes</a>
          </li>
        }
        <li class="telephone">
          <button type="button" class="theme" (click)="theme.basculer()">
            <app-icone [nom]="theme.theme() === 'sombre' ? 'soleil' : 'lune'" [taille]="20" />{{ theme.theme() === 'sombre' ? 'Thème clair' : 'Thème sombre' }}
          </button>
        </li>
      </ul>
      @if (dossier.programme() || compte.possible) {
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
      }
    </div>
  `,
  styles: `
    :host {
      flex: none;
    }

    .declencheur {
      padding-inline: var(--e1) var(--e3);
      border-color: transparent;
      background: none;
      font-weight: 600;
      white-space: nowrap;
      anchor-name: --menu-profil;
    }

    /* Le panneau est accroché au bouton : il garde sa taille quand on appuie. */
    .declencheur:active:enabled {
      scale: none;
      transform: none;
    }

    /* Sans cadre, comme les autres outils de l'en-tête : un fond au survol, et tant que le menu est ouvert. */
    .declencheur:hover,
    .declencheur:has(+ :popover-open) {
      border-color: transparent;
      background: color-mix(in srgb, var(--encre) 8%, transparent);
    }

    .chevron {
      width: 0.5rem;
      height: 0.5rem;
      margin-inline-start: var(--e1);
      border: solid var(--secondaire);
      border-width: 0 2px 2px 0;
      rotate: 45deg;
      translate: 0 -0.125rem;
      transition: rotate var(--d-court) var(--entree);
    }

    .declencheur:has(+ :popover-open) .chevron {
      rotate: 225deg;
      translate: 0 0.125rem;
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

      .chevron {
        display: none;
      }

      .nom {
        position: absolute;
        width: 1px;
        height: 1px;
        clip-path: inset(50%);
      }
    }

    .panneau {
      width: min(21rem, calc(100vw - 2 * var(--e4)));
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

    dl {
      padding: var(--e3) var(--e4);
      border-radius: var(--r-bloc);
      background: var(--surface);
    }

    ul {
      display: grid;
    }

    ul + ul {
      padding-top: var(--e3);
      border-top: 1px solid var(--bord-panneau);
    }

    /* Ailleurs, la bascule du thème est dans l'en-tête. */
    @media (min-width: 48em) {
      .telephone {
        display: none;
      }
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
      border-radius: var(--r-controle);
      background: none;
      color: var(--encre);
      text-align: start;
      text-decoration: none;
      cursor: pointer;
      transition: background var(--d-court) var(--entree);
    }

    li a:hover,
    li button:hover {
      background: color-mix(in srgb, var(--primaire) 7%, var(--panneau));
    }

    li app-icone {
      color: var(--secondaire);
    }

    li :is(a, button):hover app-icone {
      color: var(--encre);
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
