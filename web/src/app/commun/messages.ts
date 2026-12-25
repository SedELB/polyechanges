import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

export interface Message {
  texte: string;
  /** Remet l'état d'avant ; absent si rien n'a changé. */
  annuler: (() => void) | null;
  /** Le nom de ce bouton : « Annuler », ou « Revenir » quand seule la page a changé. */
  bouton: string;
}

/** Durée d'affichage d'un message, courte pour ne pas gêner. Le survol et le focus l'arrêtent, pour laisser le temps d'annuler. */
export const DUREE_MESSAGE = 3000;

/** Le message sous l'en-tête, à droite : ce qui vient de changer, et « Annuler ». Un seul à la fois. */
@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly etat = signal<Message | null>(null);
  readonly courant = this.etat.asReadonly();
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  dire(texte: string, annuler: (() => void) | null = null, bouton = 'Annuler'): void {
    this.etat.set({ texte, annuler, bouton });
    this.reprendre();
  }

  annuler(): void {
    const annuler = this.etat()?.annuler;
    this.fermer();
    annuler?.();
  }

  fermer(): void {
    this.suspendre();
    this.etat.set(null);
  }

  suspendre(): void {
    clearTimeout(this.minuterie);
  }

  reprendre(): void {
    this.suspendre();
    if (this.etat()) this.minuterie = setTimeout(() => this.etat.set(null), DUREE_MESSAGE);
  }
}

/** Affiche le message courant ; la zone `role="status"` reste dans la page pour que chaque message soit annoncé. */
@Component({
  selector: 'app-message',
  template: `
    <div
      class="zone"
      role="status"
      (mouseenter)="messages.suspendre()"
      (mouseleave)="messages.reprendre()"
      (focusin)="messages.suspendre()"
      (focusout)="messages.reprendre()"
    >
      @if (messages.courant(); as m) {
        <div class="message">
          <span>{{ m.texte }}</span>
          @if (m.annuler) {
            <button type="button" aria-keyshortcuts="Control+Z" (click)="messages.annuler()">{{ m.bouton }}</button>
          } @else {
            <button type="button" (click)="messages.fermer()">Fermer</button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .zone {
      position: fixed;
      top: calc(var(--h-tete) + var(--e3) + env(safe-area-inset-top));
      right: var(--marge);
      z-index: 40;
      max-width: calc(100% - 2 * var(--marge));
      pointer-events: none;
    }

    .message {
      display: flex;
      align-items: center;
      gap: var(--e2);
      padding: 0 var(--e1) 0 var(--e4);
      border: 1px solid var(--contour);
      border-left: 4px solid var(--primaire);
      border-radius: var(--r-controle);
      background: var(--surface);
      color: var(--encre);
      font-size: var(--t-petit);
      box-shadow: var(--o-dessus);
      pointer-events: auto;
      animation: descend var(--d-moyen) var(--entree);
    }

    button {
      flex: none;
      min-height: var(--cible);
      padding: 0 var(--e3);
      border: 0;
      border-radius: var(--r-controle);
      background: none;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }

    button:hover {
      background: color-mix(in srgb, var(--encre) 8%, transparent);
    }

    button:focus-visible {
      outline-offset: -4px;
    }

    @keyframes descend {
      from {
        opacity: 0;
        transform: translateY(-0.5rem);
      }
    }
  `,
  host: { class: 'ecran-seulement', '(document:keydown)': 'touche($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneMessage {
  protected readonly messages = inject(MessagesService);

  /** Ctrl+Z (ou ⌘Z) annule tant que le message est affiché, sans devoir s'y rendre au clavier. */
  protected touche(e: KeyboardEvent): void {
    if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    if (!this.messages.courant()?.annuler) return;
    e.preventDefault();
    this.messages.annuler();
  }
}
