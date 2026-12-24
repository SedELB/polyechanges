import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { Correspondance, CoursHote, CoursOffert, JugementRelecture } from '@shared/mvp';
import { Icone, type NomIcone } from '../commun/icone';
import { SourceLien } from '../commun/source';

const POURCENT = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });
export const pourcent = (n: number): string => `${POURCENT.format(n)}\u00a0%`;

export const NIVEAU: Record<NonNullable<CoursHote['niveau']>, string> = {
  'premier-cycle': 'Premier cycle',
  'cycles-superieurs': 'Cycles supérieurs',
};

const LANGUES = { en: 'anglais', fr: 'français' } as const;
/** « anglais ou français », ou `null` quand la page ne le dit pas. */
/** Les langues annoncées d'un cours de la liste officielle. */
export const languesOffertes = ({ anglais, francais }: Pick<CoursOffert, 'anglais' | 'francais'>): NonNullable<CoursHote['langues']> => [
  ...(anglais ? (['en'] as const) : []),
  ...(francais ? (['fr'] as const) : []),
];
export const langueDuCours = (langues: CoursHote['langues']): string | null => langues?.map((l) => LANGUES[l]).join(' ou ') ?? null;

interface Avis {
  /** En tête d'une paire. */
  texte: string;
  /** Un mot, dans une liste. */
  court: string;
  ton: string;
  icone: NomIcone;
}

export const AVIS: Record<JugementRelecture, Avis> = {
  elevee: { texte: 'Équivalence élevée', court: 'élevée', ton: 'succes', icone: 'valide' },
  moyenne: { texte: 'Équivalence moyenne', court: 'moyenne', ton: 'succes', icone: 'valide' },
  faible: { texte: 'Équivalence faible', court: 'faible', ton: 'alerte', icone: 'alerte' },
  'pas-equivalent': { texte: 'Équivalence très faible', court: 'très faible', ton: 'erreur', icone: 'alerte' },
};
const NON_RELU: Avis = { texte: 'Non relu', court: 'non relu', ton: 'secondaire', icone: 'aide' };

/** Avis de la relecture, ou « Non relu ». */
export const avisRelecture = (p: Correspondance): Avis => (p.relecture ? AVIS[p.relecture.jugement] : NON_RELU);
export const avisCourt = (p: Correspondance): string => avisRelecture(p).court;

/** Un cours du catalogue que les listes de cours donnés en 2026 ne nomment pas. */
export const HORS_LISTE =
  'Au catalogue, mais absent des listes de cours de 2026. Vérifie qu’il se donne pendant ton échange.';

const nonPublie = (v: number | string | null): string => (v === null ? 'Non disponible' : String(v));

/**
 * Une correspondance, dessinée comme un trajet : du cours de Poly au cours d'accueil. Déplié, il a un arrêt par notion ;
 * celles que le calcul n'a pas repérées sont des arrêts non desservis. Comparé par le titre seulement, il n'en a pas. L'avis de la relecture est en tête, le % est un détail.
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
  /** Les notions, une par une, ne s'affichent qu'à la demande. */
  protected readonly notionsOuvertes = signal(false);

  protected readonly pourcentage = computed(() => pourcent(this.paire().pourcentage));
  protected readonly total = computed(() => this.paire().notionsCouvertes.length + this.paire().notionsManquantes.length);
  protected readonly avis = computed(() => avisRelecture(this.paire()));
  protected readonly niveau = computed(() => {
    const n = this.hote()?.niveau;
    return n ? NIVEAU[n] : 'Non disponible';
  });
  protected readonly langue = computed(() => langueDuCours(this.hote()?.langues));
  protected readonly valeur = nonPublie;
  protected readonly horsListe = HORS_LISTE;
}
