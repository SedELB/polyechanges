import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { MouvementService } from './mouvement';

/** Ce qui s'éclaire sous le curseur. */
const ECLAIRES = '.carte, .bouton.principal, [data-relief]';
/** Distance (px) à laquelle l'action principale commence à venir vers le curseur, et la part du chemin qu'elle fait. */
const PORTEE = 40;
const ATTRAIT = 0.16;

/**
 * Les effets qui suivent le curseur, pour tout le site : un seul écouteur, aucun rendu Angular. Il écrit la place du
 * curseur dans l'élément survolé (`--mx`, `--my`, en px ; `--px`, `--py`, de -1 à 1) et approche l'action principale.
 * Le dessin est dans `mouvement.css`.
 */
@Injectable({ providedIn: 'root' })
export class EffetsPointeur {
  private readonly document = inject(DOCUMENT);
  private readonly mouvement = inject(MouvementService);
  private eclaire: HTMLElement | null = null;
  private readonly attires = new Set<HTMLElement>();
  private image = 0;

  demarrer(): void {
    const fenetre = this.document.defaultView;
    if (!fenetre || !this.mouvement.souris) return;
    this.document.addEventListener(
      'pointermove',
      (e) => {
        if (this.image || e.pointerType !== 'mouse') return;
        const { clientX, clientY, target } = e;
        this.image = fenetre.requestAnimationFrame(() => {
          this.image = 0;
          if (this.mouvement.reduit()) return this.quitter();
          this.eclairer(target as Element | null, clientX, clientY);
          this.attirer(clientX, clientY);
        });
      },
      { passive: true },
    );
    this.document.documentElement.addEventListener('pointerleave', () => this.quitter());
  }

  private eclairer(cible: Element | null, x: number, y: number): void {
    const e = cible?.closest?.<HTMLElement>(ECLAIRES) ?? null;
    if (e !== this.eclaire) {
      this.eclaire?.removeAttribute('data-lueur');
      e?.setAttribute('data-lueur', '');
      this.eclaire = e;
    }
    if (!e) return;
    const r = e.getBoundingClientRect();
    e.style.setProperty('--mx', `${Math.round(x - r.left)}px`);
    e.style.setProperty('--my', `${Math.round(y - r.top)}px`);
    if (!e.hasAttribute('data-relief')) return;
    e.style.setProperty('--px', (((x - r.left) / r.width) * 2 - 1).toFixed(3));
    e.style.setProperty('--py', (((y - r.top) / r.height) * 2 - 1).toFixed(3));
  }

  private attirer(x: number, y: number): void {
    for (const b of this.document.querySelectorAll<HTMLElement>('.bouton.principal:not(:disabled)')) {
      const r = b.getBoundingClientRect();
      const pres = x > r.left - PORTEE && x < r.right + PORTEE && y > r.top - PORTEE && y < r.bottom + PORTEE;
      if (pres) {
        const borne = (v: number) => Math.max(-8, Math.min(8, v * ATTRAIT));
        b.style.translate = `${borne(x - r.left - r.width / 2).toFixed(1)}px ${borne(y - r.top - r.height / 2).toFixed(1)}px`;
        this.attires.add(b);
      } else if (this.attires.delete(b)) b.style.translate = '';
    }
  }

  private quitter(): void {
    this.eclaire?.removeAttribute('data-lueur');
    this.eclaire = null;
    for (const b of this.attires) b.style.translate = '';
    this.attires.clear();
  }
}
