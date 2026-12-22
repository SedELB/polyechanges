import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Correspondance, CoursHote, JugementRelecture } from '@shared/mvp';
import { SourceLien } from '../commun/source';

const POURCENT = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });
const NIVEAU: Record<NonNullable<CoursHote['niveau']>, string> = {
  'premier-cycle': 'Premier cycle',
  'cycles-superieurs': 'Cycles supérieurs',
};

const AVIS: Record<JugementRelecture, string> = {
  elevee: 'équivalence élevée',
  moyenne: 'équivalence moyenne',
  faible: 'équivalence faible',
  'pas-equivalent': 'pas équivalent',
};

/**
 * Une correspondance : le cours de l'université, le % (une estimation), la justification courte (notions couvertes
 * et manquantes, crédits et heures des deux cours) et le lien vers la description.
 */
@Component({
  selector: 'app-paire',
  imports: [SourceLien],
  templateUrl: './paire.html',
  styleUrl: './paire.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaireCours {
  readonly paire = input.required<Correspondance>();
  /** Le cours de l'université (`null` s'il manque dans `cours-hotes/`). */
  readonly hote = input.required<CoursHote | null>();
  /** Nom court de l'université, pour la ligne crédits et heures. */
  readonly universite = input.required<string>();

  protected readonly pourcentage = computed(() => `${POURCENT.format(this.paire().pourcentage)} %`);
  protected readonly total = computed(() => this.paire().notionsCouvertes.length + this.paire().notionsManquantes.length);
  /** Avis de la relecture (une intelligence artificielle, jamais Poly), ou « Non relu ». */
  protected readonly avis = computed(() => {
    const r = this.paire().relecture;
    return r ? `Relu par une IA : ${AVIS[r.jugement]}` : 'Non relu';
  });
  protected readonly niveau = computed(() => {
    const n = this.hote()?.niveau;
    return n ? NIVEAU[n] : null;
  });

  protected valeur(v: number | string | null): string {
    return v === null ? 'Non disponible' : String(v);
  }

  protected liste(notions: { libelle: string }[]): string {
    return notions.map((n) => n.libelle).join(' ; ');
  }
}
