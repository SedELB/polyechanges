import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, inject, Injectable, input } from '@angular/core';

/** Le temps de survol avant qu'une bulle s'ouvre. */
export const DELAI_BULLE = 350;
const ECART = 8;

/** Une seule bulle pour tout le site, au-dessus de tout, aux couleurs du thème. */
@Injectable({ providedIn: 'root' })
export class BulleService {
  private readonly document = inject(DOCUMENT);
  private element: HTMLElement | null = null;
  private cible: HTMLElement | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  montrer(cible: HTMLElement, texte: string, delai: number): void {
    this.cacher();
    if (texte === '') return;
    this.cible = cible;
    this.minuterie = setTimeout(() => this.ouvrir(cible, texte), delai);
  }

  /** `cible` : ne ferme que la bulle de cet élément. */
  cacher(cible?: HTMLElement): void {
    if (cible && cible !== this.cible) return;
    clearTimeout(this.minuterie);
    this.cible = null;
    this.element?.hidePopover?.();
    this.document.removeEventListener('scroll', this.auDefilement, true);
    this.document.removeEventListener('keydown', this.auClavier);
  }

  private readonly auDefilement = (): void => this.cacher();
  private readonly auClavier = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.cacher();
  };

  private ouvrir(cible: HTMLElement, texte: string): void {
    if (!cible.isConnected) return;
    this.element ??= this.creer();
    const bulle = this.element;
    bulle.textContent = texte;
    bulle.showPopover?.();
    const c = cible.getBoundingClientRect();
    const b = bulle.getBoundingClientRect();
    const largeur = this.document.documentElement.clientWidth;
    const dessous = c.top < b.height + 2 * ECART;
    bulle.classList.toggle('dessous', dessous);
    bulle.style.top = `${dessous ? c.bottom + ECART : c.top - b.height - ECART}px`;
    bulle.style.left = `${Math.max(ECART, Math.min(c.left + c.width / 2 - b.width / 2, largeur - b.width - ECART))}px`;
    this.document.addEventListener('scroll', this.auDefilement, true);
    this.document.addEventListener('keydown', this.auClavier);
  }

  private creer(): HTMLElement {
    const e = this.document.createElement('div');
    e.className = 'bulle';
    e.setAttribute('popover', 'manual');
    // Le même texte est déjà dans le nom ou la description de l'élément survolé.
    e.setAttribute('aria-hidden', 'true');
    this.document.body.append(e);
    return e;
  }
}

/** Remplace l'infobulle du navigateur (`title`) : au survol, ou au focus du clavier. */
@Directive({
  selector: '[appBulle]',
  host: {
    '(mouseenter)': 'montrer()',
    '(focus)': 'auFocus()',
    '(mouseleave)': 'cacher()',
    '(blur)': 'cacher()',
    '(click)': 'cacher()',
  },
})
export class Bulle {
  readonly appBulle = input.required<string | null>();
  private readonly service = inject(BulleService);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cacher());
  }

  protected montrer(delai = DELAI_BULLE): void {
    this.service.montrer(this.hote, this.appBulle() ?? '', delai);
  }

  protected auFocus(): void {
    if (this.hote.matches(':focus-visible')) this.montrer(0);
  }

  protected cacher(): void {
    this.service.cacher(this.hote);
  }
}
