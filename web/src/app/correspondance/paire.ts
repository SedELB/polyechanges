import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Correspondance, CoursHote } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import { Deplie } from '../mouvement/deplie';
import { avisRelecture, HORS_LISTE, langueDuCours, NIVEAU } from './avis';
import { Bande, Ligne, Surete } from './notions';

const nonPublie = (v: number | string | null): string => (v === null ? 'Non disponible' : String(v));

/**
 * Une correspondance, dessinée comme un trajet : du cours de Poly au cours d'accueil. Entre les deux, une bande de points, un
 * par notion, qui se déplie en ligne avec leurs noms. Comparé par le titre seulement, il n'en a pas. L'avis de la relecture est en tête.
 */
@Component({
  selector: 'app-paire',
  imports: [Bande, Deplie, Icone, Ligne, SourceLien, Surete],
  templateUrl: './paire.html',
  styleUrl: './paire.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaireCours {
  readonly paire = input.required<Correspondance>();
  /** Titre du cours de Poly. */
  readonly titre = input.required<string>();
  /** Le cours de l'université (`null` s'il manque dans `cours-hotes/`). */
  readonly hote = input.required<CoursHote | null>();
  /** Nom de l'université. */
  readonly universite = input.required<string>();
  readonly retenu = input(false);
  /** Précision sous le bouton « Retenir » (ex. le cours sera ajouté à l'échange). */
  readonly note = input('');
  readonly retenir = output<void>();
  protected readonly avis = computed(() => avisRelecture(this.paire()));
  protected readonly niveau = computed(() => {
    const n = this.hote()?.niveau;
    return n ? NIVEAU[n] : 'Non disponible';
  });
  protected readonly langue = computed(() => langueDuCours(this.hote()?.langues));
  protected readonly valeur = nonPublie;
  protected readonly horsListe = HORS_LISTE;
}
