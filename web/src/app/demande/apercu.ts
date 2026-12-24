import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Contrat } from './contrat';
import { PIED, textesDuContrat } from './formulaire';

/** Le formulaire de Poly tel qu'il sera téléchargé : la page vierge en image, et les mêmes textes que le PDF. */
@Component({
  selector: 'app-apercu-contrat',
  template: `<svg viewBox="0 0 612 792" role="img" [attr.aria-label]="description()">
    <image href="documents/contrat-etudes-hors-quebec.webp" width="612" height="792" />
    @for (t of textes(); track $index) {
      <text [attr.x]="t.x" [attr.y]="t.y + t.taille * pied" [attr.font-size]="t.taille" [attr.text-anchor]="t.centre ? 'middle' : 'start'">{{ t.texte }}</text>
    }
  </svg>`,
  styles: `
    /* Une feuille de papier : claire dans les deux thèmes. */
    :host {
      display: block;
      color-scheme: light;
    }

    svg {
      display: block;
      width: 100%;
      height: auto;
      border-radius: var(--e1);
      background: var(--surface);
      box-shadow: var(--o-souleve);
    }

    text {
      fill: var(--primaire);
      font-family: Helvetica, Arial, sans-serif;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApercuContrat {
  readonly contrat = input.required<Contrat>();
  protected readonly pied = PIED;
  protected readonly textes = computed(() => textesDuContrat(this.contrat()));
  protected readonly description = computed(() => {
    const c = this.contrat();
    const cours = c.lignes.map((l) => `${l.hote.sigle || l.hote.titre} pour ${l.poly.sigle || 'un cours à préciser'}`).join(', ');
    return `Aperçu du contrat d’études pour ${c.universite}, ${c.trimestre.libelle}. ${c.totalCredits} crédits : ${cours}.`;
  });
}
