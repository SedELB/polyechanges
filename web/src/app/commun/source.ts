import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Source } from '@shared/mvp';

/** Lien vers la source d'une donnée, avec sa date de consultation (cahier : chaque donnée garde sa source). */
@Component({
  selector: 'app-source',
  template: `<a [href]="source().url" target="_blank" rel="noopener"
      >{{ libelle() }}<span class="visuellement-cache"> (nouvel onglet)</span></a
    ><span class="date">, consultée le {{ source().consulteLe.slice(0, 10) }}</span>`,
  styles: `
    :host {
      color: var(--secondaire);
      font-size: var(--t-petit);
    }

    a {
      display: inline-block;
      padding-block: var(--e1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceLien {
  readonly source = input.required<Source>();
  readonly libelle = input('Source');
}
