import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Correspondance, CoursHote, JugementRelecture } from '@shared/mvp';
import { Icone, type NomIcone } from '../commun/icone';
import { SourceLien } from '../commun/source';

const POURCENT = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });
export const pourcent = (n: number): string => `${POURCENT.format(n)}\u00a0%`;

const NIVEAU: Record<NonNullable<CoursHote['niveau']>, string> = {
  'premier-cycle': 'Premier cycle',
  'cycles-superieurs': 'Cycles supérieurs',
};

const AVIS: Record<JugementRelecture, { texte: string; ton: string; icone: NomIcone }> = {
  elevee: { texte: 'équivalence élevée', ton: 'succes', icone: 'valide' },
  moyenne: { texte: 'équivalence moyenne', ton: 'succes', icone: 'valide' },
  faible: { texte: 'équivalence faible', ton: 'alerte', icone: 'alerte' },
  'pas-equivalent': { texte: 'pas équivalent', ton: 'erreur', icone: 'fermer' },
};

/** Avis de la relecture (une intelligence artificielle, jamais Poly), ou « Non relu ». */
export function avisRelecture(p: Correspondance): { texte: string; ton: string; icone: NomIcone } {
  const r = p.relecture;
  if (!r) return { texte: 'Non relu', ton: 'secondaire', icone: 'aide' };
  return { ...AVIS[r.jugement], texte: `Relu par une IA, pas par Poly : ${AVIS[r.jugement].texte}` };
}

const nonPublie = (v: number | string | null): string => (v === null ? 'Non disponible' : String(v));

/**
 * Une correspondance, dessinée comme un trajet : du cours de Poly au cours d'accueil, un arrêt par notion ; les notions
 * qui manquent sont des arrêts non desservis. Le % est une estimation.
 */
@Component({
  selector: 'app-paire',
  imports: [Icone, SourceLien],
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

  protected readonly pourcentage = computed(() => pourcent(this.paire().pourcentage));
  protected readonly total = computed(() => this.paire().notionsCouvertes.length + this.paire().notionsManquantes.length);
  protected readonly avis = computed(() => avisRelecture(this.paire()));
  protected readonly niveau = computed(() => {
    const n = this.hote()?.niveau;
    return n ? NIVEAU[n] : 'Non disponible';
  });
  protected readonly valeur = nonPublie;
}
