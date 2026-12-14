import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Étape 1 : programme, cohorte et concentration (vide pour l'instant). */
@Component({
  selector: 'app-profil',
  template: `<h1>Profil</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeProfil {}
