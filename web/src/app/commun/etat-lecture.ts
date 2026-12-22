import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Resultat } from '../donnees/donnees';
import type { Lecture } from './lecture';

/** Forme du squelette, proche du contenu attendu. */
export type FormeSquelette = 'champs' | 'liste' | 'graphe' | 'carte' | 'deux';

const BLOCS: Record<FormeSquelette, number[]> = { champs: [1, 2], liste: [1, 2, 3, 4], graphe: [1], carte: [1], deux: [1, 2, 3, 4, 5] };

/**
 * Ce qu'on affiche quand une lecture n'a pas donné de données : un squelette pendant le chargement, « Non disponible »
 * si le fichier manque, ou ce qui s'est passé avec « Réessayer ». N'affiche rien quand les données sont là.
 */
@Component({
  selector: 'app-etat-lecture',
  template: `
    @let r = resultat();
    @if (r === null) {
      <div class="squelette" [class]="forme()" aria-hidden="true">
        @for (b of blocs(); track b) {
          <span></span>
        }
      </div>
      <p class="visuellement-cache" role="status">Chargement : {{ quoi() }}</p>
    } @else if (r.etat === 'absent') {
      <p class="non-disponible">{{ quoi() }} : Non disponible</p>
    } @else if (r.etat === 'erreur') {
      <div class="vide" role="alert">
        <p><strong>{{ quoi() }} : le chargement a échoué.</strong> Tes choix sont gardés. Vérifie ta connexion, puis réessaie.</p>
        <button type="button" class="bouton" (click)="lecture().recharger()">Réessayer</button>
        <details>
          <summary>Détail technique</summary>
          <p class="petit secondaire">{{ r.message }}</p>
        </details>
      </div>
    }
  `,
  styles: `
    /* Apparaît après 150 ms : une lecture rapide ne fait pas clignoter l'écran. */
    .squelette {
      display: grid;
      gap: var(--e4);
      animation: parait var(--d-court) var(--d-court) var(--entree) backwards;
    }

    span {
      height: var(--e7);
      border-radius: var(--r-bloc);
      background: linear-gradient(100deg, var(--ligne) 40%, var(--surface) 50%, var(--ligne) 60%) 0 0 / 300% 100%;
      animation: passe var(--d-attente) linear infinite;
    }

    .champs {
      max-width: 32rem;
    }

    .liste {
      gap: var(--e2);
    }

    .liste span {
      height: var(--e8);
    }

    .graphe span {
      height: 28rem;
    }

    .carte {
      padding: 0;
      background: none;
    }

    .carte span {
      height: 20rem;
      border-radius: var(--r-carte);
    }

    /* Liste et détail */
    .deux {
      gap: var(--e2) var(--e6);
      padding: 0;
    }

    .deux span {
      height: var(--e8);
    }

    .deux span:last-child {
      display: none;
    }

    @media (min-width: 48em) {
      .deux span {
        grid-column: 1;
      }

      .deux span:last-child {
        display: block;
        grid-area: 1 / 2 / 8 / 3;
        height: 28rem;
        border-radius: var(--r-carte);
      }
    }

    @keyframes parait {
      from {
        opacity: 0;
      }
    }

    @keyframes passe {
      from {
        background-position: 100% 0;
      }

      to {
        background-position: 0 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      span {
        background: var(--ligne);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtatLecture {
  readonly lecture = input.required<Lecture<unknown>>();
  /** Ce qui est lu, pour le message (ex. « Programmes »). */
  readonly quoi = input.required<string>();
  readonly forme = input<FormeSquelette>('liste');
  protected readonly resultat = computed<Resultat<unknown> | null>(() => this.lecture()());
  protected readonly blocs = computed(() => BLOCS[this.forme()]);
}
