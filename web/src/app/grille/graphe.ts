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
  viewChild,
} from '@angular/core';
import { jamaisAuContrat, type Source } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import type { CoursAffiche, GrilleAffichee } from './auChoix';
import { CaseARemplir } from './case';
import { type Arete, CARTE, disposer } from './disposition';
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
  imports: [CaseARemplir, Icone, SourceLien],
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
  readonly clic = output<string>();
  readonly ouvrirCase = output<string>();
  readonly fermerRefus = output<void>();

  private readonly cadre = viewChild.required<ElementRef<HTMLElement>>('cadre');
  private readonly boiteRefus = viewChild<ElementRef<HTMLElement>>('boiteRefus');
  /** Vrai quand la grille est défilée jusqu'à ce bout (ou tient toute dans l'écran). */
  readonly auDebut = signal(true);
  readonly aLaFin = signal(true);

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

  protected readonly jamais = jamaisAuContrat;
  protected readonly nomMode = NOM_MODE;

  constructor() {
    const fenetre = inject(DOCUMENT).defaultView;
    const destruction = inject(DestroyRef);
    afterNextRender(() => {
      this.mesurer();
      if (!fenetre?.ResizeObserver) return;
      const observateur = new fenetre.ResizeObserver(() => this.mesurer());
      observateur.observe(this.cadre().nativeElement);
      destruction.onDestroy(() => observateur.disconnect());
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

  protected mesurer(): void {
    const e = this.cadre().nativeElement;
    this.auDebut.set(e.scrollLeft <= 1);
    this.aLaFin.set(e.scrollLeft + e.clientWidth >= e.scrollWidth - 1);
  }

  /** Ferme le refus et rend le focus au cours cliqué. */
  protected compris(sigle: string): void {
    this.fermerRefus.emit();
    this.cadre().nativeElement.querySelector<HTMLElement>(`[data-sigle="${sigle}"]`)?.focus({ preventScroll: true });
  }

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  /** Lue après le nom du bouton (son texte visible, puis son état), et affichée au survol : exigences, avertissement, règle de l'échange. */
  protected description(cours: CoursAffiche): string {
    return [
      phraseExigences(cours) || 'Aucun préalable',
      this.averti().has(cours.sigle) ? 'Avertissement : exigence non respectée' : '',
      jamaisAuContrat(cours) ? 'Jamais admissible en échange' : '',
    ]
      .filter(Boolean)
      .join('. ');
  }

  /** Sous le titre : crédits non publiés, puis ce que les lignes ne montrent pas. */
  protected texteBas(cours: CoursAffiche, horsGraphe: string | null): string | null {
    // Une ligne chacun, en abrégé : la carte n'a pas la place pour plus.
    const parties = [cours.credits === null ? 'Cr. : Non disponible' : null, horsGraphe?.replace(/ crédits/g, ' cr.')].filter(Boolean);
    return parties.length ? parties.join('\n') : null;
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
