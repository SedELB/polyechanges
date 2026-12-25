import { ChangeDetectionStrategy, Component, computed, Injectable, inject, signal } from '@angular/core';

export interface Message {
  texte: string;
  /** Remet l'état d'avant ; absent si rien n'a changé. */
  annuler: (() => void) | null;
  /** Le nom de ce bouton : « Annuler », ou « Revenir » quand seule la page a changé. */
  bouton: string;
  duree: number;
}

/** Durée d'affichage d'un message, courte pour ne pas gêner. Le survol et le focus l'arrêtent, pour laisser le temps d'annuler. */
export const DUREE_MESSAGE = 3000;

/** Le message sous l'en-tête, à droite : ce qui vient de changer, et « Annuler ». Un seul à la fois. */
@Injectable({ providedIn: 'root' })
export class MessagesService {
  private readonly etat = signal<Message | null>(null);
  readonly courant = this.etat.asReadonly();
  private minuterie: ReturnType<typeof setTimeout> | undefined;

  dire(texte: string, annuler: (() => void) | null = null, bouton = 'Annuler', duree = DUREE_MESSAGE): void {
    this.etat.set({ texte, annuler, bouton, duree });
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
    const { duree } = this.etat() ?? {};
    if (duree) this.minuterie = setTimeout(() => this.etat.set(null), duree);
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
      @for (m of visibles(); track m) {
        <div class="message" animate.leave="part">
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
      display: grid;
      justify-items: end;
      position: fixed;
      top: calc(var(--h-tete) + var(--e3) + env(safe-area-inset-top));
      right: var(--marge);
      z-index: 40;
      max-width: calc(100% - 2 * var(--marge));
      pointer-events: none;
    }

    .message {
      grid-area: 1 / 1;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      gap: var(--e2);
      padding: 0 var(--e1) 0 var(--e4);
      border-radius: var(--r-controle);
      background: var(--primaire);
      color: var(--sur-primaire);
      font-size: var(--t-petit);
      box-shadow: var(--o-dessus);
      pointer-events: auto;
      animation: entre var(--d-ressort) var(--ressort-doux);
    }

    /* Plusieurs lignes, sur téléphone : le texte ne touche pas le bord. */
    .message span {
      padding-block: var(--e2);
    }

    .message.part {
      pointer-events: none;
      animation: sort var(--d-court) var(--sortie) forwards;
    }

    /* Le temps qu'il reste pour annuler ; plein tant que le message est survolé ou touché. */
    .message::after {
      content: '';
      position: absolute;
      inset: auto 0 0;
      height: 0.1875rem;
      background: color-mix(in srgb, currentcolor 55%, transparent);
      transform-origin: left;
      animation: temps var(--d-message) linear forwards;
    }

    .zone:is(:hover, :focus-within) .message::after {
      animation: none;
    }

    button {
      flex: none;
      min-height: var(--cible);
      padding: 0 var(--e3);
      border: 0;
      border-radius: var(--r-controle);
      background: none;
      color: inherit;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }

    button:hover {
      background: color-mix(in srgb, var(--sur-primaire) 16%, transparent);
    }

    button:focus-visible {
      outline-color: currentcolor;
      outline-offset: -4px;
    }

    @keyframes entre {
      from {
        opacity: 0;
        translate: var(--e6) 0;
      }

      40% {
        opacity: 1;
      }
    }

    @keyframes sort {
      to {
        opacity: 0;
        translate: var(--e5) 0;
      }
    }

    @keyframes temps {
      to {
        transform: scaleX(0);
      }
    }
  `,
  host: { class: 'ecran-seulement', '(document:keydown)': 'touche($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneMessage {
  protected readonly messages = inject(MessagesService);
  /** Un message en remplace un autre : l'ancien s'en va, le nouveau arrive et recommence son temps. */
  protected readonly visibles = computed(() => [this.messages.courant()].filter((m) => m !== null));

  /** Ctrl+Z (ou ⌘Z) annule tant que le message est affiché, sans devoir s'y rendre au clavier. */
  protected touche(e: KeyboardEvent): void {
    if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    if (!this.messages.courant()?.annuler) return;
    e.preventDefault();
    this.messages.annuler();
  }
}
