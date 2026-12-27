import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Source } from '@shared/mvp';

/** L'adresse que le site MoveOn interroge pour ses fiches : ouverte telle quelle, elle n'affiche que « 0 ». */
const MOVEON_DONNEES = 'https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php';
/** La page publique qui montre ces mêmes fiches. */
export const MOVEON_REPERTOIRE = 'https://polymtl.adv-pub.moveonca.com/report-page-3030/';

/** Lien vers la source d'une donnée ; sa date de consultation reste dans les données. */
@Component({
  selector: 'app-source',
  template: `<a [href]="url()" target="_blank" rel="noopener"
      >{{ libelle() }}<span class="visuellement-cache"> (nouvel onglet)</span></a
    >`,
  styles: `
    :host {
      color: var(--secondaire);
      font-size: var(--t-petit);
    }

    a {
      position: relative;
      display: inline-block;
      padding-block: var(--e1);
      text-decoration-line: var(--soulignement, underline);
    }

    a:hover {
      text-decoration-line: underline;
    }

    /* Zone à toucher de 44 px, sans écarter les lignes. */
    a::after {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--e2)) calc(-1 * var(--e1));
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceLien {
  readonly source = input.required<Source>();
  readonly libelle = input('Source');
  protected readonly url = computed(() => (this.source().url === MOVEON_DONNEES ? MOVEON_REPERTOIRE : this.source().url));
}
