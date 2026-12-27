import { DOCUMENT } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { Bulle } from '../commun/bulle';
import { Icone } from '../commun/icone';
import { type Arret, VISITES } from './arrets';

/** Les écrans déjà visités, dans ce navigateur. */
export const CLE_VISITES = 'polyechanges.visites';
const MARGE = 16;
const TOUR = 8;
const LARGEUR = 320;

interface Place {
  x: number;
  y: number;
  l: number;
  h: number;
  bulleX: number;
  bulleY: number;
}

/**
 * La visite d'un écran : un bouton qui appelle jusqu'à la première fois, puis quelques arrêts éclairés l'un après l'autre.
 * C'est une fenêtre modale du navigateur : Échap la ferme, le focus y reste, puis revient au bouton.
 */
@Component({
  selector: 'app-visite',
  imports: [Bulle, Icone],
  template: `
    @if (prevus().length > 0) {
      <button type="button" class="bouton icone declencheur" appBulle="Visite de la page" [class.neuf]="!vus().includes(chemin())" (click)="ouvrir()">
        <app-icone nom="aide" /><span class="visuellement-cache">Visite</span>
      </button>
    }
    <dialog #dialogue aria-label="Visite de la page" (close)="fermer()" (keydown)="touche($event)" (click)="aCote($event)">
      @if (arret(); as a) {
        <span class="tour" [class.pret]="place()" [style.left.px]="place()?.x" [style.top.px]="place()?.y" [style.width.px]="place()?.l" [style.height.px]="place()?.h"></span>
        <div #bulle class="panneau" [class.pret]="place()" [style.left.px]="place()?.bulleX" [style.top.px]="place()?.bulleY">
          <p aria-live="polite">{{ a.texte }}</p>
          <div class="pied">
            <ol aria-hidden="true">
              @for (x of arrets(); track x.cible) {
                <li [class.passe]="$index < rang()" [class.ici]="$index === rang()"></li>
              }
            </ol>
            @if (rang() > 0) {
              <button type="button" class="bouton icone" aria-label="Arrêt précédent" (click)="aller(-1)"><app-icone nom="gauche" [taille]="20" /></button>
            }
            <button type="button" class="bouton principal" autofocus (click)="aller(1)">{{ rang() === arrets().length - 1 ? 'Terminer' : 'Suivant' }}</button>
          </div>
        </div>
      }
    </dialog>
  `,
  styles: `
    /* L'icône seule : l'en-tête garde sa place, et l'infobulle la nomme. */
    .declencheur {
      position: relative;
    }

    /* Trois ondes, puis plus rien. */
    .neuf::after {
      content: '';
      position: absolute;
      left: calc(50% - 0.75rem);
      top: calc(50% - 0.75rem);
      width: 1.5rem;
      height: 1.5rem;
      border: 2px solid var(--echange);
      border-radius: 50%;
      opacity: 0;
      animation: onde var(--d-attente) var(--d-attente) var(--entree) 3;
      pointer-events: none;
    }

    dialog {
      position: fixed;
      inset: 0;
      width: 100vw;
      max-width: none;
      height: 100dvh;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      overflow: hidden;
      background: none;
      color: var(--encre);
    }

    dialog::backdrop {
      background: none;
    }

    /* Le projecteur : tout s'assombrit, sauf ce qu'on montre. Il glisse d'un arrêt à l'autre. */
    .tour {
      position: absolute;
      border: 2px solid var(--echange);
      border-radius: var(--r-bloc);
      box-shadow: 0 0 0 200vmax var(--voile);
      opacity: 0;
      pointer-events: none;
    }

    .panneau {
      position: absolute;
      display: grid;
      gap: var(--e4);
      width: min(20rem, calc(100vw - 2 * var(--e4)));
      padding: var(--e4);
      box-shadow: var(--o-dessus);
      opacity: 0;
    }

    .pret {
      opacity: 1;
      transition:
        opacity var(--d-moyen) var(--entree),
        left var(--d-ressort) var(--ressort-doux),
        top var(--d-ressort) var(--ressort-doux),
        width var(--d-ressort) var(--ressort-doux),
        height var(--d-ressort) var(--ressort-doux);
    }

    .pied {
      display: flex;
      align-items: center;
      gap: var(--e2);
    }

    ol {
      display: flex;
      flex: 1;
    }

    /* Les arrêts de la visite, sur leur ligne. */
    li {
      position: relative;
      width: 1.375rem;
      height: 0.75rem;
    }

    li:not(:last-child)::before {
      content: '';
      position: absolute;
      left: calc(50% - 0.75rem);
      top: 0.25rem;
      width: 100%;
      height: 0.25rem;
      background:
        linear-gradient(var(--echange), var(--echange)) left / 0 100% no-repeat,
        color-mix(in srgb, var(--echange) 28%, var(--panneau));
      transition: background-size var(--d-long) var(--course);
    }

    .passe:not(:last-child)::before {
      background-size: 100% 100%, auto;
    }

    li::after {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      width: 0.75rem;
      height: 0.75rem;
      border: 3px solid var(--echange);
      border-radius: 50%;
      background: var(--panneau);
      transition:
        background var(--d-court) var(--entree),
        scale var(--d-ressort) var(--ressort);
    }

    .passe::after,
    .ici::after {
      background: var(--echange);
    }

    .ici::after {
      scale: 1.3;
    }

    @media (max-width: 47.99em) {
      .declencheur {
        width: var(--cible);
        padding: 0;
      }

      .declencheur span {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
  `,
  host: { class: 'ecran-seulement', '(window:resize)': 'placer()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Visite {
  /** L'écran ouvert. */
  readonly chemin = input.required<string>();

  private readonly document = inject(DOCUMENT);
  private readonly injecteur = inject(Injector);
  private readonly stockage = this.document.defaultView?.localStorage ?? null;
  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');
  private readonly bulle = viewChild<ElementRef<HTMLElement>>('bulle');

  protected readonly prevus = computed(() => VISITES[this.chemin()] ?? []);
  protected readonly vus = signal<readonly string[]>(this.lire());
  protected readonly arrets = signal<readonly Arret[]>([]);
  protected readonly rang = signal(0);
  protected readonly arret = computed(() => this.arrets()[this.rang()] ?? null);
  protected readonly place = signal<Place | null>(null);

  protected ouvrir(): void {
    this.arrets.set(this.prevus().filter((a) => this.trouver(a)));
    this.noter();
    if (this.arrets().length === 0) return;
    this.rang.set(0);
    this.place.set(null);
    // Le contenu d'abord : la fenêtre donne alors le focus à « Suivant ».
    afterNextRender(
      () => {
        this.dialogue().nativeElement.showModal();
        this.montrer();
      },
      { injector: this.injecteur },
    );
  }

  protected aller(pas: 1 | -1): void {
    if (this.rang() + pas >= this.arrets().length) return this.dialogue().nativeElement.close();
    this.rang.update((r) => Math.max(0, r + pas));
    this.montrer();
  }

  protected fermer(): void {
    this.arrets.set([]);
  }

  protected touche(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight' && this.rang() < this.arrets().length - 1) this.aller(1);
    if (e.key === 'ArrowLeft') this.aller(-1);
  }

  /** Un clic dans l'ombre ferme la visite. */
  protected aCote(e: Event): void {
    if (e.target === e.currentTarget) this.dialogue().nativeElement.close();
  }

  /** Au premier arrêt, la phrase est déjà là ; aux suivants, elle s'écrit au prochain rendu. */
  private montrer(): void {
    const arret = this.arret();
    if (arret) this.trouver(arret)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    this.placer();
    // La phrase est écrite : la bulle a sa hauteur, on peut la placer pour de bon.
    afterNextRender(() => this.placer(), { injector: this.injecteur });
  }

  /** Le projecteur entoure la cible ; la bulle va dessous, sinon dessus, sinon en bas de l'écran. */
  protected placer(): void {
    const arret = this.arret();
    const cible = arret && this.trouver(arret);
    const bulle = this.bulle()?.nativeElement;
    if (!cible || !bulle) return;
    const { clientWidth: large, clientHeight: haut } = this.document.documentElement;
    const r = cible.getBoundingClientRect();
    const x = Math.max(TOUR, r.left - TOUR);
    const y = Math.max(TOUR, r.top - TOUR);
    const l = Math.min(large - TOUR, r.right + TOUR) - x;
    const h = Math.min(haut - TOUR, r.bottom + TOUR) - y;
    const hauteur = bulle.offsetHeight;
    const largeur = Math.min(LARGEUR, large - 2 * MARGE);
    const dessous = y + h + MARGE;
    const dessus = y - MARGE - hauteur;
    this.place.set({
      x,
      y,
      l,
      h,
      bulleX: Math.max(MARGE, Math.min(x + l / 2 - largeur / 2, large - largeur - MARGE)),
      bulleY: dessous + hauteur + MARGE <= haut ? dessous : dessus >= MARGE ? dessus : haut - hauteur - MARGE,
    });
  }

  private trouver(a: Arret): HTMLElement | null {
    return [...this.document.querySelectorAll<HTMLElement>(a.cible)].find((e) => e.checkVisibility?.() ?? true) ?? null;
  }

  private noter(): void {
    if (this.vus().includes(this.chemin())) return;
    this.vus.update((v) => [...v, this.chemin()]);
    try {
      this.stockage?.setItem(CLE_VISITES, JSON.stringify(this.vus()));
    } catch {
      // Stockage indisponible : le bouton appellera encore la prochaine fois.
    }
  }

  private lire(): readonly string[] {
    try {
      const vus: unknown = JSON.parse(this.stockage?.getItem(CLE_VISITES) ?? '[]');
      return Array.isArray(vus) ? vus.filter((v) => typeof v === 'string') : [];
    } catch {
      return [];
    }
  }
}
