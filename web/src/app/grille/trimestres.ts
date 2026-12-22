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
import { type CoursGrille, type Grille, jamaisAuContrat, type SectionVide } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import type { ChoixGrille, Mode } from '../parcours/parcours';
import { disposer, titreSection } from './disposition';
import type { Refus } from './graphe';
import { type Avertissement, modeDe } from './regles';
import { phraseExigences, texteAvertissement } from './textes';

/** Distance (px) à partir de laquelle un glissement du doigt change de trimestre. */
const GLISSEMENT = 60;

/** La grille sur téléphone : un trimestre par écran, préalables écrits en toutes lettres. */
@Component({
  selector: 'app-trimestres',
  imports: [Icone, SourceLien],
  templateUrl: './trimestres.html',
  styleUrl: './trimestres.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Trimestres implements OnInit {
  readonly grille = input.required<Grille>();
  readonly choix = input.required<ChoixGrille>();
  readonly mode = input.required<Mode>();
  readonly avertissements = input.required<Avertissement[]>();
  readonly refus = input<Refus | null>(null);
  readonly clic = output<string>();
  readonly fermerRefus = output<void>();

  protected readonly trimestres = computed(() => {
    const d = disposer(this.grille());
    return d.colonnes.map((c) => {
      const cours: CoursGrille[] = [];
      const sections: SectionVide[] = [];
      for (const n of d.noeuds) {
        if (n.x !== c.x) continue;
        if (n.genre === 'cours') cours.push(n.cours);
        else sections.push(n.section);
      }
      const credits = [...cours, ...sections].reduce((t, x) => t + (x.credits ?? 0), 0);
      // « Automne 3 » situe déjà le trimestre ; un titre sans numéro a besoin de l'année.
      return { titre: /\d/.test(c.titre) ? c.titre : `${c.titre}, année ${c.annee}`, cours, sections, credits };
    });
  });
  protected readonly indice = signal(0);
  protected readonly trimestre = computed(() => this.trimestres()[Math.min(this.indice(), this.trimestres().length - 1)]);
  private readonly parAverti = computed(() => new Map(this.avertissements().map((a) => [a.cours.sigle, texteAvertissement(a)])));

  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly boiteRefus = viewChild<ElementRef<HTMLElement>>('boiteRefus');

  protected readonly titreSection = titreSection;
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
    const i = this.trimestres().findIndex((t) => t.cours.some((c) => !faits.has(c.sigle)));
    this.indice.set(Math.max(0, i));
  }

  protected aller(i: number): void {
    if (i >= 0 && i < this.trimestres().length) this.indice.set(i);
  }

  protected modeDe(sigle: string): Mode | null {
    return modeDe(sigle, this.choix());
  }

  protected etat(c: CoursGrille): string {
    const m = this.modeDe(c.sigle);
    if (m) return m === 'complete' ? 'Complété' : 'En échange';
    return c.credits === null ? 'Crédits : Non disponible' : `${c.credits} cr.`;
  }

  protected details(c: CoursGrille): string {
    return [phraseExigences(c), jamaisAuContrat(c) ? 'Jamais admissible en échange' : ''].filter(Boolean).join('. ');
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
