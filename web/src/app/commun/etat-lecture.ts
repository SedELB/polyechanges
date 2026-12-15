import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Resultat } from '../donnees/donnees';

/**
 * Ce qu'on affiche quand une lecture n'a pas donné de données : chargement, fichier absent (« Non disponible ») ou
 * fichier illisible. N'affiche rien quand les données sont là.
 */
@Component({
  selector: 'app-etat-lecture',
  template: `
    @let r = resultat();
    @if (r === null) {
      <p class="secondaire" role="status">Chargement…</p>
    } @else if (r.etat === 'absent') {
      <p class="non-disponible">{{ quoi() }} : Non disponible</p>
    } @else if (r.etat === 'erreur') {
      <p class="erreur" role="alert">{{ quoi() }} : les données n’ont pas pu être lues ({{ r.message }}).</p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtatLecture {
  /** `null` pendant le chargement. */
  readonly resultat = input.required<Resultat<unknown> | null>();
  /** Ce qui est lu, pour le message (ex. « Programmes »). */
  readonly quoi = input.required<string>();
}
