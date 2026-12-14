import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Étape 2 : grille de cheminement interactive (vide pour l'instant). */
@Component({
  selector: 'app-grille',
  template: `<h1>Grille</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeGrille {}
