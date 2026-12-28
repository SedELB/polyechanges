import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Icone } from './icone';

/** Ce qui se montre à la fois dans une longue liste : elle garde la même hauteur, et se tourne comme un carnet. */
export const PAR_PAGE = 5;

/** La tranche d'une liste à la page demandée (à partir de 0) ; au-delà de la fin, la dernière. */
export function tranche<T>(liste: readonly T[], page: number, taille = PAR_PAGE): readonly T[] {
  const debut = Math.max(0, Math.min(page, Math.ceil(liste.length / taille) - 1)) * taille;
  return liste.slice(debut, debut + taille);
}

/** « 1 à 5 sur 44 universités », entre deux flèches. Ne se montre pas si tout tient sur une page. */
@Component({
  selector: 'app-pages',
  imports: [Icone],
  template: `
    @if (total() > taille()) {
      <!-- Au bout, un bouton reste là, éteint : le focus ne se perd pas. -->
      <button type="button" class="bouton" [attr.aria-label]="'Précédents, ' + quoi()" [attr.aria-disabled]="courante() === 0" (click)="aller(-1)"><app-icone nom="gauche" [taille]="20" /></button>
      <p role="status">{{ debut() }} à {{ fin() }} <span class="secondaire">sur {{ total() }} {{ quoi() }}</span></p>
      <button type="button" class="bouton" [attr.aria-label]="'Suivants, ' + quoi()" [attr.aria-disabled]="courante() === derniere()" (click)="aller(1)"><app-icone nom="droite" [taille]="20" /></button>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--e3);
      font-variant-numeric: tabular-nums;
    }

    :host:empty {
      display: none;
    }

    .bouton {
      justify-content: center;
      width: var(--cible);
      min-width: 0;
      padding: 0;
    }

    [aria-disabled='true'] {
      opacity: 0.35;
      cursor: default;
    }

    @media (max-width: 47.99em) {
      :host {
        justify-content: space-between;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pages {
  readonly total = input.required<number>();
  readonly taille = input(PAR_PAGE);
  /** Ce qu'on compte, au pluriel : « universités », « cours ». */
  readonly quoi = input.required<string>();
  readonly page = model.required<number>();
  /** Le haut de la liste, ramené à l'écran s'il en est sorti. */
  readonly haut = input<HTMLElement | null>(null);

  protected readonly derniere = computed(() => Math.max(0, Math.ceil(this.total() / this.taille()) - 1));
  protected readonly courante = computed(() => Math.min(this.page(), this.derniere()));
  protected readonly debut = computed(() => this.courante() * this.taille() + 1);
  protected readonly fin = computed(() => Math.min(this.total(), this.debut() + this.taille() - 1));

  protected aller(pas: number): void {
    const vers = this.courante() + pas;
    if (vers < 0 || vers > this.derniere()) return;
    this.page.set(vers);
    const haut = this.haut();
    if (haut && haut.getBoundingClientRect().top < 0) haut.scrollIntoView?.({ block: 'start' });
  }
}
