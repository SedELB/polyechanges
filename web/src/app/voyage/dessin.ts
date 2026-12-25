import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { nomCourt } from '../universite/geo';
import type { Geometrie } from './geometrie';
import { type Arret, arretCours, BILAN, choixDe, rangDe } from './plan';

/** Les détours qui passent à côté des choix laissés vides : on ne les voit que s'ils servent. */
const DETOURS = ['3-8', '5-8'];

/** Le plan du trajet. Il se dessine seul ; `placer` bouge la caméra et `rouler` amène le train le long de `enCours`. */
@Component({
  selector: 'app-dessin-trajet',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    <svg #cadre>
      <g #monde>
        @for (e of g().etages; track e.nom) {
          <rect class="etage" [attr.x]="g().bande.x" [attr.y]="e.y" [attr.width]="g().bande.largeur" [attr.height]="e.hauteur" rx="40" />
          <text class="nom-etage" [attr.x]="e.x" [attr.y]="e.base" [attr.text-anchor]="e.ancre" [attr.font-size]="g().texte.etage">{{ e.nom }}</text>
        }
        @for (v of prevues(); track v) {
          <path class="voie" [attr.d]="g().voies[v]" />
        }
        @for (v of faites(); track v) {
          <path class="trace" [class.echange]="enEchange(v)" [attr.d]="g().voies[v]" />
        }
        @if (enCours(); as v) {
          <path #trace class="trace" [class.echange]="enEchange(v)" [attr.d]="g().voies[v]" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" />
        }
        <ng-template #arret let-a>
          <circle class="halo" r="25" />
          <g class="corps">
            <circle class="disque" r="19" />
            <path class="coche" d="M-8 .7l5.4 5.6L8.8-6" />
          </g>
          @let ou = place(a);
          <text class="nom" [attr.text-anchor]="ou.ancre" [attr.x]="ou.x" [attr.y]="ou.lignes[0]" [attr.font-size]="g().texte.nom">{{ a.titre + ' ' }}</text>
          <text class="detail" [attr.text-anchor]="ou.ancre" [attr.x]="ou.x" [attr.y]="ou.lignes[1]" [attr.font-size]="g().texte.detail">{{ court(a) }}</text>
        </ng-template>
        @for (a of arrets(); track a.rang) {
          @if (liens() && a.vers) {
            <a
              [routerLink]="a.vers"
              [queryParams]="a.params"
              [class]="classe(a)"
              [attr.aria-label]="nomDe(a)"
              [attr.aria-current]="a.etat === 'ici' ? 'step' : null"
              [attr.transform]="ou(a)"
              (click)="ouvre.emit(a)"
            >
              <ng-container [ngTemplateOutlet]="arret" [ngTemplateOutletContext]="{ $implicit: a }" />
            </a>
          } @else {
            <g [class]="classe(a)" [attr.transform]="ou(a)">
              <ng-container [ngTemplateOutlet]="arret" [ngTemplateOutletContext]="{ $implicit: a }" />
            </g>
          }
        }
        @if (enCours(); as v) {
          <rect #train class="train" opacity="0" [class.echange]="enEchange(v)" x="-23" y="-11" width="46" height="22" rx="11" />
        }
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      --sol: var(--surface);
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
      min-height: inherit;
    }

    text {
      fill: var(--encre);
      stroke: var(--sol);
      stroke-width: 7;
      stroke-linejoin: round;
      paint-order: stroke;
    }

    .etage {
      fill: var(--sol);
    }

    .nom-etage {
      fill: var(--ligne);
      stroke: none;
      font-weight: 700;
    }

    .nom {
      font-weight: 700;
    }

    .detail {
      fill: var(--secondaire);
    }

    .arret {
      --teinte: var(--primaire);
      transition: opacity var(--d-long) var(--entree);
    }

    .arret.echange {
      --teinte: var(--echange);
    }

    .avenir .nom {
      fill: var(--secondaire);
      font-weight: 600;
    }

    .saute {
      opacity: 0.35;
    }

    .voie {
      fill: none;
      stroke: var(--contour);
      stroke-width: 4;
      stroke-dasharray: 3 11;
      stroke-linecap: round;
      opacity: 0.75;
    }

    .trace {
      fill: none;
      stroke: var(--primaire);
      stroke-width: 11;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .trace.echange {
      stroke: var(--echange);
    }

    .train {
      fill: var(--primaire);
      stroke: var(--sol);
      stroke-width: 4;
    }

    .train.echange {
      fill: var(--echange);
    }

    .corps,
    .halo {
      transform-box: fill-box;
      transform-origin: center;
    }

    .disque {
      fill: var(--sol);
      stroke: var(--contour);
      stroke-width: 5;
      transition: fill var(--d-court) var(--entree);
    }

    .fait .disque {
      fill: var(--teinte);
      stroke: var(--teinte);
    }

    .ici .disque {
      stroke: var(--teinte);
      stroke-width: 9;
    }

    .coche {
      fill: none;
      stroke: var(--sur-primaire);
      stroke-width: 4.3;
      stroke-linecap: round;
      stroke-linejoin: round;
      opacity: 0;
    }

    .fait .coche {
      opacity: 1;
    }

    .fait .corps,
    .ici .corps {
      animation: pose var(--d-ressort) var(--ressort);
    }

    .halo {
      fill: var(--teinte);
      opacity: 0;
    }

    .ici .halo {
      animation: onde var(--d-attente) var(--entree) 3;
    }

    a {
      cursor: pointer;
      outline: none;
    }

    a .corps {
      transition: scale var(--d-ressort) var(--ressort);
    }

    a:hover .corps {
      scale: 1.25;
    }

    a:is(:hover, :focus-visible) .nom {
      text-decoration: underline;
      text-decoration-thickness: 3px;
      text-underline-offset: 6px;
    }

    a:focus-visible .halo {
      animation: none;
      opacity: 0.35;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DessinTrajet {
  readonly g = input.required<Geometrie>();
  readonly arrets = input.required<readonly Arret[]>();
  readonly faites = input.required<readonly string[]>();
  /** La voie que le train parcourt. */
  readonly enCours = input<string | null>(null);
  /** Les arrêts atteints mènent à leur page. */
  readonly liens = input(false);
  readonly ouvre = output<Arret>();

  private readonly cadre = viewChild.required<ElementRef<SVGSVGElement>>('cadre');
  private readonly monde = viewChild.required<ElementRef<SVGGElement>>('monde');
  private readonly trace = viewChild<ElementRef<SVGPathElement>>('trace');
  private readonly train = viewChild<ElementRef<SVGRectElement>>('train');
  private taille = { l: 0, h: 0 };

  /** Tout le chemin en pointillé, sauf les détours et ce que le train refait en arrière d'une branche à l'autre. */
  protected readonly prevues = computed(() => Object.keys(this.g().voies).filter((v) => !DETOURS.includes(v) && Number(v.split('-')[0]) <= BILAN));

  /** À appeler une fois affiché, et quand la fenêtre change de taille ; redonne la place disponible. */
  mesurer(): { l: number; h: number } {
    const { clientWidth: l, clientHeight: h } = this.cadre().nativeElement;
    return (this.taille = { l, h });
  }

  /** Met le point (x, y) du plan au milieu du cadre, à l'échelle `k`. */
  placer(x: number, y: number, k: number): void {
    this.monde().nativeElement.setAttribute('transform', `translate(${this.taille.l / 2} ${this.taille.h / 2}) scale(${k}) translate(${-x} ${-y})`);
  }

  /** Trace la voie jusqu'à la part `p` de sa longueur, le train au bout ; redonne où il est. */
  rouler(p: number): { x: number; y: number } {
    const trace = this.trace()!.nativeElement;
    const longueur = trace.getTotalLength();
    const en = (l: number) => trace.getPointAtLength(Math.max(0, Math.min(longueur, l)));
    const [ici, avant, apres] = [en(longueur * p), en(longueur * p - 2), en(longueur * p + 2)];
    trace.setAttribute('stroke-dashoffset', String(1 - p));
    const angle = (Math.atan2(apres.y - avant.y, apres.x - avant.x) * 180) / Math.PI;
    const train = this.train()!.nativeElement;
    train.setAttribute('transform', `translate(${ici.x} ${ici.y}) rotate(${angle})`);
    // À l'arrêt, le train est dans la station.
    train.setAttribute('opacity', p > 0 && p < 1 ? '1' : '0');
    return ici;
  }

  protected ou(a: Arret): string {
    return `translate(${this.g().arrets[a.rang].join(' ')})`;
  }

  /** Où s'écrit le nom d'un arrêt : dessous, ou à droite au bout d'une branche. */
  protected place(a: Arret): { ancre: 'middle' | 'start'; x: number; lignes: readonly [number, number]; max: number } {
    const { texte, cote } = this.g();
    return a.rang > BILAN ? { ancre: 'start', ...cote } : { ancre: 'middle', x: 0, lignes: texte.lignes, max: texte.max };
  }

  protected court(a: Arret): string {
    return nomCourt(a.detail, this.place(a).max);
  }

  protected classe(a: Arret): string {
    return `arret ${a.ligne} ${a.etat}${a.saute ? ' saute' : ''}`;
  }

  /** Une voie de l'échange touche au moins un arrêt d'un choix. */
  protected enEchange(voie: string): boolean {
    return voie.split('-').some((r) => choixDe(Number(r)) !== null);
  }

  /** Le nom lu : ce qui est écrit, puis ce que seul le dessin montre. */
  protected nomDe(a: Arret): string {
    const n = choixDe(a.rang);
    const choix = n !== null && a.rang === arretCours(n) ? `, ${rangDe(n)} choix` : '';
    return `${a.titre} ${this.court(a)}`.trim() + choix + (a.etat === 'fait' ? ' (fait)' : '');
  }
}
