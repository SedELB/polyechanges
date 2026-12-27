import { ChangeDetectionStrategy, Component, computed, ElementRef, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { contient } from './texte';
import { Icone } from './icone';

export interface OptionCombo {
  valeur: string;
  libelle: string;
  /** Précision affichée à droite, et cherchée elle aussi (le pays d'une université). */
  detail?: string;
}

/** Au-delà, la liste demande de préciser au lieu de tout montrer. */
const MAX_VISIBLES = 60;

/**
 * Une liste où l'on écrit : « corée » montre la Corée du Sud. Se manipule aussi au clavier (flèches, Entrée, Échap), selon
 * le modèle « combobox » de l'ARIA.
 */
@Component({
  selector: 'app-combo',
  imports: [Icone],
  // L'identifiant va au champ : le garder aussi sur l'hôte couperait le lien entre l'étiquette et lui.
  host: { '[attr.id]': 'null' },
  template: `
    <label [attr.for]="id()">{{ etiquette() }}</label>
    <div class="cadre" (focusout)="quitter($event)">
      <input
        #champ
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        aria-autocomplete="list"
        [id]="id()"
        [attr.aria-expanded]="ouvert()"
        [attr.aria-controls]="id() + '-liste'"
        [attr.aria-activedescendant]="ouvert() && active() >= 0 ? id() + '-' + active() : null"
        [placeholder]="indice()"
        [value]="texte()"
        (focus)="champ.select()"
        (click)="ouvrir()"
        (input)="chercher(champ.value)"
        (keydown)="clavier($event)"
      />
      @if (valeur() !== null) {
        <button type="button" class="bouton icone" [attr.aria-label]="'Effacer : ' + etiquette()" (click)="choisir(null); champ.focus()">
          <app-icone nom="fermer" [taille]="16" />
        </button>
      }
      <ul #liste role="listbox" [id]="id() + '-liste'" [attr.aria-label]="etiquette()" [hidden]="!ouvert()">
        @for (o of visibles(); track o.valeur; let i = $index) {
          <li
            role="option"
            [id]="id() + '-' + i"
            [class.active]="i === active()"
            [attr.aria-selected]="o.valeur === valeur()"
            (mousedown)="$event.preventDefault()"
            (click)="choisir(o.valeur)"
          >
            <span>{{ o.libelle }}</span>
            @if (o.detail) {
              <span class="detail">{{ o.detail }}</span>
            }
          </li>
        } @empty {
          <li class="rien" role="option" aria-disabled="true" aria-selected="false">Rien ne correspond à « {{ recherche() }} »</li>
        }
      </ul>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--e2);
      min-width: 0;
    }

    label {
      font-weight: 600;
    }

    .cadre {
      position: relative;
    }

    input {
      width: 100%;
      min-height: var(--e7);
      padding: var(--e1) var(--e7) var(--e1) var(--e4);
      border: 1px solid var(--contour);
      border-radius: var(--r-controle);
      background: var(--fond);
      text-overflow: ellipsis;
    }

    input::placeholder {
      color: var(--secondaire);
      opacity: 1;
    }

    input:hover {
      border-color: var(--encre);
    }

    /* La flèche se tourne vers la liste ouverte. */
    .cadre::after {
      content: '';
      position: absolute;
      top: calc(var(--e5) - 0.375rem);
      right: var(--e4);
      width: 0.5rem;
      height: 0.5rem;
      border: solid var(--secondaire);
      border-width: 0 2px 2px 0;
      rotate: 45deg;
      pointer-events: none;
      transition: rotate var(--d-long) var(--ressort-doux);
    }

    .cadre:has([aria-expanded='true'])::after {
      rotate: 225deg;
      translate: 0 0.25rem;
    }

    .cadre:has(.icone)::after {
      display: none;
    }

    .icone {
      animation: pose var(--d-ressort) var(--ressort);
      position: absolute;
      top: 0;
      right: 0;
      width: var(--e7);
      height: var(--e7);
    }

    ul {
      position: absolute;
      inset: calc(100% + var(--e1)) 0 auto;
      z-index: 20;
      max-height: 20rem;
      padding: var(--e1);
      overflow-y: auto;
      border: 1px solid var(--bord-panneau);
      border-radius: var(--r-bloc);
      background: var(--panneau);
      box-shadow: var(--o-dessus);
      transform-origin: top;
      transition:
        opacity var(--d-court) var(--entree),
        translate var(--d-long) var(--ressort-doux),
        display var(--d-court) allow-discrete;
    }

    ul[hidden] {
      opacity: 0;
      translate: 0 calc(-1 * var(--e2));
    }

    @starting-style {
      ul:not([hidden]) {
        opacity: 0;
        translate: 0 calc(-1 * var(--e2));
      }
    }

    li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--e3);
      min-height: var(--cible);
      padding: var(--e1) var(--e3);
      border-radius: var(--r-controle);
      line-height: var(--interligne-titre);
      cursor: pointer;
      transition: background var(--d-court) var(--entree);
    }

    li:not(.rien):hover {
      background: color-mix(in srgb, var(--encre) 5%, var(--panneau));
    }

    li.active {
      background: color-mix(in srgb, var(--primaire) 7%, var(--panneau));
    }

    li[aria-selected='true'] {
      font-weight: 600;
    }

    .detail {
      flex: none;
      max-width: 45%;
      color: var(--secondaire);
      font-size: var(--t-petit);
      font-weight: 400;
      text-align: right;
    }

    .rien {
      color: var(--secondaire);
      cursor: default;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Combo {
  readonly id = input.required<string>();
  readonly etiquette = input.required<string>();
  readonly options = input.required<readonly OptionCombo[]>();
  /** La valeur choisie, ou `null`. */
  readonly valeur = input<string | null>(null);
  /** Ce qu'on lit dans le champ vide. */
  readonly indice = input('');
  readonly choisie = output<string | null>();

  protected readonly ouvert = signal(false);
  private readonly libelle = computed(() => this.options().find((o) => o.valeur === this.valeur())?.libelle ?? '');
  /** Ce qui est écrit ; revient au libellé choisi quand la valeur change. */
  protected readonly texte = linkedSignal(() => this.libelle());
  /** Vide tant que rien n'est tapé : la liste s'ouvre alors en entier. */
  protected readonly recherche = signal('');
  protected readonly visibles = computed(() =>
    this.options().filter((o) => contient(`${o.libelle} ${o.detail ?? ''}`, this.recherche())).slice(0, MAX_VISIBLES),
  );
  protected readonly active = signal(-1);
  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');
  private readonly liste = viewChild.required<ElementRef<HTMLElement>>('liste');

  protected ouvrir(): void {
    if (this.ouvert()) return;
    this.recherche.set('');
    this.active.set(-1);
    this.ouvert.set(true);
  }

  protected chercher(texte: string): void {
    this.texte.set(texte);
    this.recherche.set(texte);
    this.ouvert.set(true);
    // Entrée choisit la première réponse sans devoir descendre dessus.
    this.active.set(texte && this.visibles().length > 0 ? 0 : -1);
  }

  protected choisir(valeur: string | null): void {
    this.fermer();
    if (valeur !== this.valeur()) this.choisie.emit(valeur);
  }

  protected clavier(e: KeyboardEvent): void {
    const n = this.visibles().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.ouvert()) this.ouvrir();
      if (n === 0) return;
      const pas = e.key === 'ArrowDown' ? 1 : -1;
      this.active.update((a) => (a < 0 && pas < 0 ? n - 1 : (a + pas + n) % n));
      this.liste().nativeElement.children[this.active()]?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'Enter' && this.ouvert()) {
      e.preventDefault();
      const o = this.visibles()[this.active()];
      if (o) this.choisir(o.valeur);
      else if (this.champ().nativeElement.value === '') this.choisir(null);
    } else if (e.key === 'Escape' && this.ouvert()) {
      e.preventDefault();
      this.fermer();
    }
  }

  /** Le focus part ailleurs : un champ vidé efface le choix, un texte sans choix revient à l'ancien. */
  protected quitter(e: FocusEvent): void {
    if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) return;
    if (this.ouvert() && this.champ().nativeElement.value === '' && this.valeur() !== null) this.choisir(null);
    else this.fermer();
  }

  private fermer(): void {
    this.ouvert.set(false);
    this.recherche.set('');
    this.texte.set(this.libelle());
    this.champ().nativeElement.value = this.libelle();
  }
}
