import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  type OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { jamaisAuContrat } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import { type CoursAffiche, type Emplacement, type GrilleAffichee, seCoche } from './auChoix';
import { CaseARemplir } from './case';
import { nomTrimestre, titreSection, trimestresDe } from './disposition';
import type { Refus } from './graphe';
import { type Avertissement, modeDe } from './regles';
import { phraseExigences, texteAvertissement } from './textes';

/** Distance (px) à partir de laquelle un glissement du doigt change de trimestre. */
const GLISSEMENT = 60;

/** La grille sur téléphone : un trimestre par écran, préalables écrits en toutes lettres. */
@Component({
  selector: 'app-trimestres',
  imports: [CaseARemplir, Icone, SourceLien],
  templateUrl: './trimestres.html',
  styleUrl: './trimestres.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Trimestres implements OnInit {
  readonly grille = input.required<GrilleAffichee>();
  readonly choix = input.required<ChoixGrille>();
  readonly mode = input.required<Mode>();
  readonly avertissements = input.required<Avertissement[]>();
  readonly refus = input<Refus | null>(null);
  /** La case dont les cours sont affichés, et celles d'une autre orientation que la commencée. */
  readonly caseOuverte = input<string | null>(null);
  readonly casesAutres = input<ReadonlySet<string>>(new Set());
  /** Les emplacements qu'un clic coche tout de suite, sans choisir de cours. */
  readonly casesLibres = input<ReadonlySet<string>>(new Set());
  /** Les cases qui acceptent n'importe quel cours de l'université d'accueil. */
  readonly horsPoly = input<ReadonlySet<string>>(new Set());
  /** Les cases au choix entre quelques cours, et lesquels. */
  readonly courtes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly clic = output<string>();
  readonly clicTrimestre = output<string[]>();
  readonly ouvrirCase = output<string>();
  readonly fermerRefus = output<void>();

  protected readonly trimestres = computed(() =>
    trimestresDe(this.grille()).map((t) => ({ ...t, elements: t.elements.map((e) => ({ ...e, id: e.emplacement?.id ?? e.cours!.sigle })) })),
  );
  protected readonly seCoche = seCoche;
  protected readonly nomCase = ({ section, cle }: Emplacement): string => (this.horsPoly().has(cle) ? 'Cours libre' : titreSection(section));
  protected readonly indice = signal(0);
  /** Les fiches arrivent du côté où l'on va : 1 vers la fin, -1 vers le début. */
  protected readonly sens = signal<1 | -1>(1);
  protected readonly trimestre = computed(() => this.trimestres()[Math.min(this.indice(), this.trimestres().length - 1)]);
  private readonly parAverti = computed(() => new Map(this.avertissements().map((a) => [a.cours.sigle, texteAvertissement(a)])));

  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly boiteRefus = viewChild<ElementRef<HTMLElement>>('boiteRefus');

  private depart: { x: number; y: number } | null = null;

  constructor() {
    // Un refus sous le dernier cours visible ne reste pas caché par les barres du bas.
    afterRenderEffect(() => {
      this.boiteRefus()?.nativeElement.scrollIntoView?.({ block: 'nearest' });
    });
  }

  /** Ferme le refus et rend le focus au cours touché. */
  protected compris(sigle: string): void {
    this.fermerRefus.emit();
    this.hote.nativeElement.querySelector<HTMLElement>(`[data-sigle="${sigle}"]`)?.focus({ preventScroll: true });
  }

  /** S'ouvre sur le premier trimestre qui n'est pas entièrement complété. */
  ngOnInit(): void {
    const faits = new Set(this.choix().dejaCompletes);
    const i = this.trimestres().findIndex((t) => t.elements.some((e) => e.cours && !faits.has(e.cours.sigle)));
    this.indice.set(Math.max(0, i));
  }

  protected aller(i: number): void {
    if (i < 0 || i >= this.trimestres().length) return;
    this.sens.set(i < this.indice() ? -1 : 1);
    this.indice.set(i);
  }

  /** Tous les cours du trimestre sont pris, d'une façon ou de l'autre. */
  protected fait(sigles: readonly string[]): boolean {
    return sigles.length > 0 && sigles.every((s) => this.modeDe(s) !== null);
  }

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  protected etat(c: CoursAffiche): string {
    const m = this.modeDe(c.sigle);
    if (m) return m === 'complete' ? 'Complété' : 'En échange';
    return c.credits === null ? 'Crédits : Non disponible' : `${c.credits} cr.`;
  }

  protected toutCoche(sigles: readonly string[]): boolean {
    return sigles.length > 0 && sigles.every((s) => this.modeDe(s) === this.mode());
  }

  protected details(c: CoursAffiche): string {
    return [c.position.trimestre === 'ete' ? nomTrimestre({ ...c.position, libelle: null }) : '', phraseExigences(c), jamaisAuContrat(c) ? 'Jamais admissible en échange' : ''].filter(Boolean).join('. ');
  }

  protected avertissement(sigle: string): string | null {
    return this.parAverti().get(sigle) ?? null;
  }

  protected toucher(e: TouchEvent): void {
    const t = e.touches[0];
    this.depart = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null;
  }

  protected lacher(e: TouchEvent): void {
    const t = e.changedTouches[0];
    if (!this.depart || !t) return;
    const dx = t.clientX - this.depart.x;
    const dy = t.clientY - this.depart.y;
    this.depart = null;
    // Un défilement vertical un peu penché ne change pas de trimestre.
    if (Math.abs(dx) > GLISSEMENT && Math.abs(dx) > 2 * Math.abs(dy)) this.aller(this.indice() + (dx < 0 ? 1 : -1));
  }
}
