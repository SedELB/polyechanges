import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';

/** Où en est l'étudiant, en quatre lignes : son cheminement, ses crédits en échange et ses choix d'universités. */
@Component({
  selector: 'dl[app-etudes]',
  template: `
    <div>
      <dt>Programme</dt>
      <dd>{{ dossier.programme()?.nom ?? 'À choisir' }}</dd>
    </div>
    @if (dossier.concentration(); as k) {
      <div>
        <dt>Cheminement</dt>
        <dd>{{ dossier.cohorte()?.id }}, {{ k.nom }}</dd>
      </div>
      <div>
        <dt>En échange</dt>
        <dd>{{ dossier.creditsEchange() }} crédits</dd>
      </div>
    }
    @if (guide.universites().length > 0) {
      <div>
        <dt>Universités</dt>
        @for (u of guide.universites(); track u.id) {
          <dd>{{ u.rang ? u.rang + ' : ' : '' }}{{ u.nom }}</dd>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--e2);
    }

    div {
      display: grid;
      grid-template-columns: 6rem minmax(0, 1fr);
      gap: var(--e1) var(--e3);
      align-items: baseline;
    }

    dt {
      color: var(--secondaire);
      font-size: var(--t-petit);
    }

    dd {
      grid-column: 2;
      font-weight: 600;
      line-height: var(--interligne-titre);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Etudes {
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);
}
