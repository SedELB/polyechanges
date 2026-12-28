import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Tracés des icônes, sur une grille de 24 px, dessinés au trait. */
const TRACES = {
  lune: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  soleil: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  mouvement: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8a2.5 2.5 0 1 1-2.5 2.5',
  valide: 'M5 12.5l5 5L19.5 7',
  cadenas: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3',
  gauche: 'M15 5l-7 7 7 7',
  droite: 'M9 5l7 7-7 7',
  annuler: 'M8 5L3.5 9.5L8 14M3.5 9.5H14a5.5 5.5 0 0 1 0 11H9',
  haut: 'M5 15l7-7 7 7',
  fermer: 'M6 6l12 12M18 6L6 18',
  alerte: 'M12 4L2.5 20h19zM12 10v4M12 17v.1',
  aide: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.7M12 16.7v.1',
  externe: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  imprimer: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z',
  profil: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4 4-6 8-6s8 2 8 6',
  grille: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  universite: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  cours: 'M4 8h13l-3-3M20 16H7l3 3',
  bilan: 'M6 3h9l4 4v14H6zM9 13l2 2 4-4',
  dossier: 'M3 6h7l2 2h9v11H3z',
  trajet: 'M16 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 5H9a3.5 3.5 0 0 0 0 7h6a3.5 3.5 0 0 1 0 7H8',
  sortie: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
} as const;

export type NomIcone = keyof typeof TRACES;

/** Icône décorative : le texte à côté, ou l'`aria-label` du bouton, dit toujours la même chose. */
@Component({
  selector: 'app-icone',
  template: `<svg
    [attr.width]="taille()"
    [attr.height]="taille()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path [attr.d]="trace()" pathLength="1" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icone {
  readonly nom = input.required<NomIcone>();
  readonly taille = input(24);
  protected readonly trace = computed(() => TRACES[this.nom()]);
}
