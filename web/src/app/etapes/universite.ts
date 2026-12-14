import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Étape 3 : choix de l'université (vide pour l'instant). */
@Component({
  selector: 'app-universite',
  template: `<h1>Université</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeUniversite {}
