import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { CoursGrille, Grille } from '@shared/mvp';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import { CARTE, disposer } from './disposition';
import { type Avertissement, modeDe, texteExigence } from './regles';

const NOM_MODE: Record<Mode, string> = { complete: 'Déjà complété', echange: 'À faire en échange' };

/**
 * Graphe des préalables : un cours par carte, à sa place de la grille officielle (colonnes par trimestre), flèches
 * PRE (trait plein) et CO (pointillé). Un clic sur une carte est remonté au parent, qui applique les règles.
 */
@Component({
  selector: 'app-graphe-grille',
  templateUrl: './graphe.html',
  styleUrl: './graphe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GrapheGrille {
  readonly grille = input.required<Grille>();
  readonly choix = input.required<ChoixGrille>();
  readonly mode = input.required<Mode>();
  readonly avertissements = input.required<Avertissement[]>();
  readonly clic = output<string>();

  protected readonly carte = CARTE;
  protected readonly disposition = computed(() => disposer(this.grille()));
  /** Cours survolé ou au focus : ses flèches sont mises en avant. */
  protected readonly actif = signal<string | null>(null);
  protected readonly averti = computed(() => new Set(this.avertissements().map((a) => a.cours.sigle)));

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  protected libelle(cours: CoursGrille): string {
    const mode = this.modeDe(cours.sigle);
    return `${cours.sigle}, ${cours.titre}, ${cours.credits} crédits, ${mode ? NOM_MODE[mode] : 'non coché'}`;
  }

  /** Description lue après le libellé : PRE, CO et avertissement. */
  protected description(cours: CoursGrille): string {
    const pre = cours.prealables.map(texteExigence).join(' et ');
    const co = cours.corequis.map(texteExigence).join(' et ');
    const parties = [pre ? `Préalables : ${pre}.` : 'Aucun préalable.', co ? `Corequis : ${co}.` : ''];
    if (this.averti().has(cours.sigle)) parties.push('Avertissement : exigence non respectée.');
    return parties.filter(Boolean).join(' ');
  }

  protected relie(de: string, vers: string): boolean {
    const a = this.actif();
    return a !== null && (a === de || a === vers);
  }
}
