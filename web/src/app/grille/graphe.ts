import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { type CoursGrille, type Grille, jamaisAuContrat, type Source } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import { type Arete, CARTE, disposer, titreSection } from './disposition';
import { type Avertissement, modeDe } from './regles';
import { NOM_MODE, phraseExigences } from './textes';

/** Un clic refusé : le cours, ce qui l'empêche, et la règle officielle s'il y en a une. */
export interface Refus {
  sigle: string;
  message: string;
  source: Source | null;
}

const LARGEUR_REFUS = 288;

/**
 * La grille comme un plan de lignes : un cours par station, à sa place de la grille officielle (colonnes par
 * trimestre) ; préalables en trait plein, corequis en pointillé. Un clic est remonté au parent, qui applique les règles.
 */
@Component({
  selector: 'app-graphe-grille',
  imports: [Icone, SourceLien],
  templateUrl: './graphe.html',
  styleUrl: './graphe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GrapheGrille {
  readonly grille = input.required<Grille>();
  readonly choix = input.required<ChoixGrille>();
  readonly mode = input.required<Mode>();
  readonly avertissements = input.required<Avertissement[]>();
  readonly refus = input<Refus | null>(null);
  readonly clic = output<string>();
  readonly fermerRefus = output<void>();

  protected readonly carte = CARTE;
  protected readonly disposition = computed(() => disposer(this.grille()));
  /** Cours survolé ou au focus : ses lignes sont mises en avant. */
  protected readonly actif = signal<string | null>(null);
  protected readonly averti = computed(() => new Set(this.avertissements().map((a) => a.cours.sigle)));

  /** Bandes alternées, une année sur deux. */
  protected readonly zones = computed(() => {
    const { annees, largeur } = this.disposition();
    return annees.map((a, i) => ({
      x: i === 0 ? 0 : a.x - 22,
      largeur: (annees[i + 1]?.x ?? largeur + 22) - 22 - (i === 0 ? 0 : a.x - 22),
      teintee: i % 2 === 1,
    }));
  });

  /** Les lignes avec leur couleur ; celles de l'échange se dessinent en dernier, par-dessus les autres. */
  protected readonly lignes = computed(() => {
    const ordre = { neutre: 0, faite: 1, echange: 2 };
    return this.disposition()
      .aretes.map((a) => ({ ...a, etat: this.etatLigne(a) }))
      .sort((a, b) => ordre[a.etat] - ordre[b.etat]);
  });

  /** Place de la bulle de refus : sous le cours, sans sortir du plan. */
  protected readonly bulle = computed(() => {
    const r = this.refus();
    const d = this.disposition();
    const n = d.noeuds.find((x) => x.genre === 'cours' && x.cours.sigle === r?.sigle);
    if (!r || !n) return null;
    return { ...r, x: Math.max(8, Math.min(n.x, d.largeur - LARGEUR_REFUS - 8)), y: n.y + 38 };
  });

  protected readonly titreSection = titreSection;
  protected readonly jamais = jamaisAuContrat;

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  protected libelle(cours: CoursGrille): string {
    const mode = this.modeDe(cours.sigle);
    const credits = cours.credits === null ? 'crédits Non disponible' : `${cours.credits} crédits`;
    return `${cours.sigle}, ${cours.titre}, ${credits}, ${mode ? NOM_MODE[mode] : 'non coché'}`;
  }

  /** Lue après le libellé, et affichée au survol : exigences, avertissement, règle de l'échange. */
  protected description(cours: CoursGrille): string {
    return [
      phraseExigences(cours) || 'Aucun préalable',
      this.averti().has(cours.sigle) ? 'Avertissement : exigence non respectée' : '',
      jamaisAuContrat(cours) ? 'Jamais admissible en échange' : '',
    ]
      .filter(Boolean)
      .join('. ');
  }

  /** Sous le titre : crédits non publiés, puis ce que les lignes ne montrent pas. */
  protected texteBas(cours: CoursGrille, horsGraphe: string | null): string | null {
    const parties = [cours.credits === null ? 'Crédits : Non disponible' : null, horsGraphe].filter(Boolean);
    return parties.length ? parties.join(', ') : null;
  }

  protected relie(de: string, vers: string): boolean {
    const a = this.actif();
    return a !== null && (a === de || a === vers);
  }

  private etatLigne(a: Arete): 'neutre' | 'faite' | 'echange' {
    const arrivee = this.modeDe(a.vers);
    if (arrivee === 'echange') return 'echange';
    return arrivee === 'complete' && this.modeDe(a.de) === 'complete' ? 'faite' : 'neutre';
  }
}
