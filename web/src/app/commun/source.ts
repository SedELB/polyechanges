import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Source } from '@shared/mvp';

/** Lien vers la source d'une donnée, avec sa date de consultation (cahier : chaque donnée garde sa source). */
@Component({
  selector: 'app-source',
  template: `<a class="source" [href]="source().url" target="_blank" rel="noopener">{{ libelle() }}</a
    ><span class="source-date"> (consultée le {{ source().consulteLe.slice(0, 10) }})</span>`,
  styles: `
    :host {
      font-size: 0.875rem;
      color: var(--secondaire);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SourceLien {
  readonly source = input.required<Source>();
  readonly libelle = input('Source');
}
