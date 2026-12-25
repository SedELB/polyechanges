import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Bulle } from '../commun/bulle';
import { jamaisAuContrat, type Source } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import type { CoursAffiche, GrilleAffichee } from './auChoix';
import { CaseARemplir } from './case';
import { type Arete, disposer, estStage, lignesDesRangees, MESURES, mesurer, trimestresDe } from './disposition';
import { type Avertissement, modeDe } from './regles';
import { NOM_MODE, phraseExigences } from './textes';

/** Un clic refusé : le cours, ce qui l'empêche, et la règle officielle s'il y en a une. */
export interface Refus {
  sigle: string;
  message: string;
  source: Source | null;
}

const LARGEUR_REFUS = 288;
/** Hauteur de la barre du bas (4rem), de sa bordure et de l'espace qui la précède (`--e2`). */
const BAS_ECRAN = 74;

/**
 * La grille comme un plan de lignes : un cours par station, à sa place de la grille officielle (colonnes par
 * trimestre) ; préalables en trait plein, corequis en pointillé. Un clic est remonté au parent, qui applique les règles.
 */
@Component({
  selector: 'app-graphe-grille',
  imports: [Bulle, CaseARemplir, Icone, SourceLien],
  templateUrl: './graphe.html',
  styleUrl: './graphe.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GrapheGrille {
  readonly grille = input.required<GrilleAffichee>();
  readonly choix = input.required<ChoixGrille>();
  readonly mode = input.required<Mode>();
  readonly avertissements = input.required<Avertissement[]>();
  readonly refus = input<Refus | null>(null);
  /** La case dont les cours sont affichés à côté, et celles d'une autre orientation que la commencée. */
  readonly caseOuverte = input<string | null>(null);
  readonly casesAutres = input<ReadonlySet<string>>(new Set());
  /** Les cases où un clic met un cours libre en échange. */
  readonly casesLibres = input<ReadonlySet<string>>(new Set());
  readonly clic = output<string>();
  /** Un clic sur le titre d'une colonne : les cours du trimestre. */
  readonly clicTrimestre = output<string[]>();
  readonly ouvrirCase = output<string>();
  readonly fermerRefus = output<void>();

  private readonly cadre = viewChild.required<ElementRef<HTMLElement>>('cadre');
  private readonly boiteRefus = viewChild<ElementRef<HTMLElement>>('boiteRefus');
  /** Vrai quand la grille est défilée jusqu'à ce bout (ou tient toute dans l'écran). */
  readonly auDebut = signal(true);
  readonly aLaFin = signal(true);

  /** La place que l'écran laisse au plan : tout y tient quand c'est possible. */
  private readonly place = signal({ largeur: 0, hauteur: 0 });
  private readonly trimestres = computed(() => trimestresDe(this.grille()));
  protected readonly mesures = computed(() => {
    const { largeur, hauteur } = this.place();
    const t = this.trimestres();
    return largeur > 0 ? mesurer(largeur, hauteur, t.length, (lignes) => lignesDesRangees(this.grille(), t, lignes)) : MESURES;
  });
  protected readonly disposition = computed(() => disposer(this.grille(), this.mesures(), this.trimestres()));
  /** Cours survolé ou au focus : ses lignes sont mises en avant. */
  protected readonly actif = signal<string | null>(null);
  protected readonly averti = computed(() => new Set(this.avertissements().map((a) => a.cours.sigle)));

  /** Bandes alternées, une année sur deux. */
  protected readonly zones = computed(() => {
    const { colonnes, largeur } = this.disposition();
    const demi = this.mesures().ecartX / 2;
    const debuts = colonnes.filter((c, i) => c.annee !== colonnes[i - 1]?.annee).map((c, i) => (i === 0 ? 0 : c.x - demi));
    return debuts.map((x, i) => ({ x, largeur: (debuts[i + 1] ?? largeur) - x, teintee: i % 2 === 1 }));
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
    const n = d.noeuds.find((x) => x.cours && x.cours.sigle === r?.sigle);
    if (!r || !n) return null;
    return { ...r, x: Math.max(8, Math.min(n.x, d.largeur - LARGEUR_REFUS - 8)), y: n.y + 32 };
  });

  protected readonly jamais = jamaisAuContrat;
  protected readonly stage = estStage;
  protected readonly nomMode = NOM_MODE;

  constructor() {
    const fenetre = inject(DOCUMENT).defaultView;
    const destruction = inject(DestroyRef);
    const ajuster = () => {
      const e = this.cadre().nativeElement;
      // Ni la bordure ni la barre de défilement ne comptent ; la barre du bas de l'écran reste sous le plan.
      const haut = e.getBoundingClientRect().top + (fenetre?.scrollY ?? 0) + e.offsetHeight - e.clientHeight;
      const place = { largeur: e.clientWidth, hauteur: (fenetre?.innerHeight ?? 0) - haut - BAS_ECRAN };
      const avant = this.place();
      if (avant.largeur !== place.largeur || Math.abs(avant.hauteur - place.hauteur) > 1) this.place.set(place);
      this.mesurerDefilement();
    };
    afterNextRender(() => {
      ajuster();
      if (!fenetre?.ResizeObserver) return;
      const observateur = new fenetre.ResizeObserver(ajuster);
      observateur.observe(this.cadre().nativeElement);
      fenetre.addEventListener('resize', ajuster);
      destruction.onDestroy(() => {
        observateur.disconnect();
        fenetre.removeEventListener('resize', ajuster);
      });
    });
    // Le plan a changé de taille : sa place, et ce qui défile, sont mesurés une fois redessiné.
    afterRenderEffect(() => {
      this.disposition();
      untracked(ajuster);
    });
    // Le panneau rétrécit le plan : la case ouverte reste en vue.
    afterRenderEffect(() => {
      const cle = this.caseOuverte();
      if (cle === null) return;
      const cases = [...this.cadre().nativeElement.querySelectorAll<HTMLElement>('[data-case]')];
      cases.find((c) => c.dataset['case'] === cle)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
    // Un refus au bord du plan se montre en entier.
    afterRenderEffect(() => {
      if (this.bulle()) this.boiteRefus()?.nativeElement.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  }

  /** Fait défiler presque un écran de trimestres, vers la fin (1) ou vers le début (-1). */
  defiler(sens: 1 | -1): void {
    const e = this.cadre().nativeElement;
    e.scrollBy({ left: sens * e.clientWidth * 0.8 });
  }

  protected mesurerDefilement(): void {
    const e = this.cadre().nativeElement;
    this.auDebut.set(e.scrollLeft <= 1);
    this.aLaFin.set(e.scrollLeft + e.clientWidth >= e.scrollWidth - 1);
  }

  /** Ferme le refus et rend le focus au cours cliqué. */
  protected compris(sigle: string): void {
    this.fermerRefus.emit();
    this.cadre().nativeElement.querySelector<HTMLElement>(`[data-sigle="${sigle}"]`)?.focus({ preventScroll: true });
  }

  /** Vrai quand tous les cours du trimestre sont cochés dans le mode choisi. */
  protected toutCoche(sigles: readonly string[]): boolean {
    return sigles.length > 0 && sigles.every((s) => this.modeDe(s) === this.mode());
  }

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  /** Lue après le nom du bouton (son texte visible, puis son état), et affichée au survol : exigences, avertissement, règle de l'échange. */
  protected description(cours: CoursAffiche): string {
    return [
      cours.libre ? 'Tu choisiras ce cours à l’étape Correspondance' : phraseExigences(cours) || 'Aucun préalable',
      this.averti().has(cours.sigle) ? 'Avertissement : exigence non respectée' : '',
      jamaisAuContrat(cours) ? 'Jamais admissible en échange' : '',
      cours.case ? 'Un clic le retire' : '',
    ]
      .filter(Boolean)
      .join('. ');
  }

  /** Sous le titre : crédits non publiés, puis ce que les lignes ne montrent pas. */
  protected texteBas(cours: CoursAffiche, horsGraphe: string | null): string | null {
    const credits = cours.credits === null ? 'Cr. : Non disponible' : null;
    // Dans une case, à côté de « Changer » : les crédits, comme dans une case vide. Les préalables sont au survol.
    if (cours.case) return credits ?? `${cours.credits} cr.`;
    // En abrégé, sur une ligne : le texte complet est au survol.
    const parties = [credits, horsGraphe?.replace(/ crédits/g, ' cr.')].filter(Boolean);
    return parties.length ? parties.join(' · ') : null;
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
