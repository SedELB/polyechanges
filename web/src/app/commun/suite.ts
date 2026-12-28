import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuideService } from '../parcours/guide';
import { AVANCE } from '../voyage/plan';
import { Icone } from './icone';

/**
 * Barre du bas de chaque étape. À gauche, partir : revenir, ou quitter. À droite, avancer : où tu en es (contenu projeté ; `cote` se
 * met avant), collé à la seule action principale de l'écran, qu'il explique : un lien (`vers`) ou un bouton (`action`). Avec un
 * libellé seul, le bouton est éteint : l'étape n'est pas finie et le contenu dit ce qu'il manque.
 */
@Component({
  selector: 'app-suite',
  imports: [Icone, RouterLink],
  template: `
    <div class="page">
      @if (retour(); as r) {
        <a class="bouton retour" [routerLink]="r"><app-icone nom="gauche" [taille]="20" /><span>Retour</span></a>
      }
      @if (retour()) {
        <button type="button" class="bouton quitter" (click)="guide.quitter()">Enregistrer et quitter</button>
      }
      <div class="milieu"><ng-content select="[cote]" /></div>
      <div class="etat"><ng-content /></div>
      @if (vers(); as v) {
        <a class="bouton principal" [routerLink]="v" [queryParams]="params()" [info]="avance" (click)="action.emit()">{{ libelle() }}</a>
      } @else if (agit()) {
        <button type="button" class="bouton principal" (click)="action.emit()">{{ libelle() }}</button>
      } @else if (libelle()) {
        <button type="button" class="bouton principal" disabled [attr.aria-busy]="occupe() ? 'true' : null">{{ libelle() }}</button>
      }
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      /* 1 px sous le bord de la barre d'étapes : rien ne passe entre les deux. */
      bottom: max(0px, calc(var(--h-barre) + env(safe-area-inset-bottom) - 1px));
      z-index: 15;
      display: block;
      border-top: 1px solid var(--ligne);
      background: var(--verre);
      backdrop-filter: var(--flou);
    }

    .page {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--e3);
      min-height: var(--e8);
      padding-block: var(--e2);
    }

    .etat {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      min-width: 0;
      overflow: hidden;
      line-height: 1.3;
      text-align: right;
    }

    .milieu {
      display: flex;
      gap: var(--e3);
      margin-left: auto;
    }

    .bouton {
      flex: none;
    }

    /* Sur téléphone et tablette, « Enregistrer et quitter » est dans le menu du profil. */
    .quitter {
      display: none;
      border-color: var(--encre);
      font-weight: 600;
    }

    @media (min-width: 64em) {
      .quitter {
        display: inline-flex;
      }
    }

    .bouton:disabled {
      border-color: transparent;
      background: var(--surface);
      color: var(--secondaire);
      cursor: default;
    }

    @media (max-width: 47.99em) {
      .page {
        gap: var(--e2);
      }

      .bouton {
        padding-inline: var(--e4);
      }

      /* Sur un très petit écran, le libellé passe sur deux lignes plutôt que de sortir. */
      .principal {
        flex-shrink: 1;
        min-width: 0;
        line-height: 1.2;
      }

      .retour {
        width: var(--cible);
        padding: 0;
      }

      .retour span {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
  `,
  host: { class: 'ecran-seulement' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Suite {
  protected readonly guide = inject(GuideService);
  /** L'action principale finit l'étape : le voyage jusqu'à la suivante se montre. */
  protected readonly avance = AVANCE;
  /** L'écran d'avant. */
  readonly retour = input<string | null>(null);
  readonly vers = input<string | null>(null);
  readonly params = input<Record<string, string>>({});
  readonly libelle = input('');
  /** `true` : un bouton qui émet `action`, à la place d'un lien (qui l'émet aussi, avant d'ouvrir sa page). */
  readonly agit = input(false);
  /** Un travail est en cours : le bouton éteint le montre. */
  readonly occupe = input(false);
  readonly action = output<void>();
}
