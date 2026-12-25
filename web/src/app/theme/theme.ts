import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, signal } from '@angular/core';
import { MouvementService } from '../mouvement/mouvement';
import { etendreDepuis } from '../mouvement/passage';

export type Theme = 'clair' | 'sombre';

/** Clé du choix mémorisé (aussi lue par le script de `index.html`, avant le premier affichage). */
export const CLE_THEME = 'polyechanges.theme';

/**
 * Thème clair ou sombre : suit le système tant que l'utilisateur n'a rien choisi ; un choix est mémorisé
 * (localStorage) et posé sur `<html data-theme>`.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly fenetre = this.document.defaultView;
  private readonly mouvement = inject(MouvementService);
  private readonly requeteSysteme =
    typeof this.fenetre?.matchMedia === 'function' ? this.fenetre.matchMedia('(prefers-color-scheme: dark)') : null;

  private readonly choix = signal<Theme | null>(this.lireChoix());
  private readonly systemeSombre = signal(this.requeteSysteme?.matches ?? false);

  /** Le thème affiché. */
  readonly theme = computed<Theme>(() => this.choix() ?? (this.systemeSombre() ? 'sombre' : 'clair'));

  constructor() {
    this.requeteSysteme?.addEventListener('change', (e) => this.systemeSombre.set(e.matches));
  }

  basculer(): void {
    const theme: Theme = this.theme() === 'sombre' ? 'clair' : 'sombre';
    etendreDepuis(this.document, this.mouvement.reduit(), () => {
      this.choix.set(theme);
      this.document.documentElement.dataset['theme'] = theme;
    });
    try {
      this.fenetre?.localStorage.setItem(CLE_THEME, theme);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le choix vaut pour cette visite seulement.
    }
  }

  private lireChoix(): Theme | null {
    try {
      const theme = this.fenetre?.localStorage.getItem(CLE_THEME);
      return theme === 'clair' || theme === 'sombre' ? theme : null;
    } catch {
      return null;
    }
  }
}
