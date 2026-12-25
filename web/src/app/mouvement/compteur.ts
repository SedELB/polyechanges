import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Un nombre qui roule d'une valeur à l'autre, comme sur un tableau de gare. Le vrai nombre est dans la page (lu, copié,
 * imprimé) ; les chiffres qui bougent sont seulement dessinés.
 */
@Component({
  selector: 'app-compteur',
  template: `<span class="lu">{{ valeur() }}</span
    ><span class="rouleau" aria-hidden="true"
      >@for (c of signes(); track c.rang) {<span [class]="c.classe" [style.--n]="c.n" [attr.data-signe]="c.signe"></span>}</span
    >`,
  styles: `
    :host {
      display: inline-block;
      position: relative;
      --n: 0;
      font-variant-numeric: tabular-nums;
    }

    .lu {
      position: absolute;
      inset: 0;
      color: transparent;
    }

    .rouleau {
      display: inline-flex;
      height: 1lh;
      overflow: clip;
      vertical-align: bottom;
    }

    .chiffre::before {
      content: '0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9';
      display: block;
      white-space: pre;
      translate: 0 calc(var(--n) * -1lh);
      transition: translate var(--d-ressort) var(--ressort-doux);
    }

    @starting-style {
      .chiffre::before {
        translate: 0 0;
      }
    }

    .autre::before {
      content: attr(data-signe);
    }

    @media print {
      .lu {
        position: static;
        color: inherit;
      }

      .rouleau {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Compteur {
  readonly valeur = input.required<number | string>();

  /** Les signes, repérés par leur rang depuis la droite : les unités restent les unités quand le nombre s'allonge. */
  protected readonly signes = computed(() => {
    const signes = [...String(this.valeur())];
    return signes.map((s, i) => {
      const chiffre = /\d/.test(s);
      return { rang: signes.length - i, classe: chiffre ? 'chiffre' : 'autre', n: chiffre ? Number(s) : 0, signe: chiffre ? null : s };
    });
  });
}
