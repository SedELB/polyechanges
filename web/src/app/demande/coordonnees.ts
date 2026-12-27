import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ParcoursService } from '../parcours/parcours';
import { type Coordonnee, erreursCoordonnees } from './contrat';

const CHAMPS: readonly { cle: Coordonnee; libelle: string; type: 'text' | 'email'; auto: string; clavier: string }[] = [
  { cle: 'nom', libelle: 'Nom', type: 'text', auto: 'family-name', clavier: 'text' },
  { cle: 'prenom', libelle: 'Prénom', type: 'text', auto: 'given-name', clavier: 'text' },
  { cle: 'matricule', libelle: 'Matricule', type: 'text', auto: 'off', clavier: 'numeric' },
  { cle: 'courriel', libelle: 'Courriel', type: 'email', auto: 'email', clavier: 'email' },
];

/** Nom, prénom, matricule et courriel : les mêmes au contrat et dans « Mes informations ». */
@Component({
  selector: 'app-coordonnees',
  template: `
    @for (c of champs; track c.cle) {
      <div class="champ">
        <label [for]="'c-' + c.cle">{{ c.libelle }}</label>
        <input
          class="saisie"
          [id]="'c-' + c.cle"
          [type]="c.type"
          [attr.autocomplete]="c.auto"
          [attr.inputmode]="c.clavier"
          [value]="parcours.demande()[c.cle]"
          [attr.aria-invalid]="erreur(c.cle) ? 'true' : null"
          [attr.aria-describedby]="erreur(c.cle) ? 'e-' + c.cle : null"
          (input)="ecrire(c.cle, $any($event.target).value)"
          (blur)="quitter(c.cle)"
        />
        @if (erreur(c.cle); as e) {
          <p class="petit erreur" [id]="'e-' + c.cle">{{ e }}</p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--e4);
      align-content: start;
    }

    .champ {
      align-content: start;
      gap: var(--e1);
    }

    @media (min-width: 64em) {
      :host(.large) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
  host: { '[class.large]': 'facultatif()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Coordonnees {
  protected readonly parcours = inject(ParcoursService);
  protected readonly champs = CHAMPS;

  /** Vrai hors du contrat : un champ vide n'est pas une erreur. */
  readonly facultatif = input(false);
  /** Les champs déjà quittés : une erreur ne se montre pas avant. */
  private readonly quittes = signal<ReadonlySet<Coordonnee>>(new Set());
  private readonly lues = computed(() => erreursCoordonnees(this.parcours.demande()));

  protected erreur(champ: Coordonnee): string | null {
    if (!this.quittes().has(champ) || (this.facultatif() && this.parcours.demande()[champ].trim() === '')) return null;
    return this.lues()[champ] ?? null;
  }

  protected ecrire(champ: Coordonnee, valeur: string): void {
    this.parcours.majDemande({ [champ]: valeur });
  }

  protected quitter(champ: Coordonnee): void {
    this.quittes.update((q) => new Set([...q, champ]));
  }

  montrerErreurs(): void {
    this.quittes.set(new Set(CHAMPS.map((c) => c.cle)));
  }
}
