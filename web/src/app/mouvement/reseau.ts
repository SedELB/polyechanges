import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcranService } from '../commun/ecran';
import { donneesDe, lecture } from '../commun/lecture';
import { Bulle } from '../commun/bulle';
import { DonneesService } from '../donnees/donnees';
import { DossierService, nomPays } from '../parcours/dossier';

/** Le dessin, en unités du SVG : large à côté du titre, plus court sur un petit ordinateur, étroit sur téléphone. */
const LARGE = { l: 720, h: 420, gare: 16, centre: 146, elan: 34, fin: 556, lignes: 7, ecart: 9, pas: 20, cours: 5 };
const MOYEN = { l: 520, h: 400, gare: 10, centre: 116, elan: 24, fin: 376, lignes: 7, ecart: 8, pas: 12, cours: 5 };
const ETROIT = { l: 358, h: 300, gare: 0, centre: 88, elan: 14, fin: 238, lignes: 5, ecart: 8, pas: 8, cours: 3 };
const RAYON = 12;
const SOUS_LA_BOITE = 24;

/** Une ligne de la correspondance vers un pays : à plat, une diagonale à 45°, puis à plat. */
export function tracerBranche(x0: number, y0: number, xTour: number, y1: number, x1: number): string {
  const dy = y1 - y0;
  if (Math.abs(dy) < 1) return `M${x0} ${y0}H${x1}`;
  const s = Math.sign(dy);
  const r = Math.min(RAYON, Math.abs(dy) / 2);
  const d = r * Math.SQRT1_2;
  const xBas = xTour + Math.abs(dy);
  return `M${x0} ${y0}H${xTour - r}Q${xTour} ${y0} ${xTour + d} ${y0 + s * d}L${xBas - d} ${y1 - s * d}Q${xBas} ${y1} ${xBas + r} ${y1}H${x1}`;
}

/**
 * Le plan du réseau, sur l'accueil : un vrai cours de Poly, et une ligne vers chaque pays où il a le plus d'équivalents.
 * Plus il y en a, plus la ligne est large. Un autre cours redessine le plan ; un pays ouvre ses équivalents.
 * C'est la scène du logo : la ligne vient du titre, dans le champ de Poly (`accueil.ts`), et des avions en papier partent sans
 * arrêt, un pays après l'autre.
 */
@Component({
  selector: 'app-reseau',
  imports: [Bulle, RouterLink],
  template: `
    @let d = dessin();
    @if (choisi(); as c) {
      <div class="entete">
        <h2>Où faire {{ c.sigle }}&nbsp;?</h2>
        <div class="cours" role="group" aria-label="Voir les équivalents d’un cours">
          @for (x of cours(); track x.sigle) {
            <button type="button" [attr.aria-pressed]="x.sigle === c.sigle" [appBulle]="x.titre" (click)="voulu.set(x.sigle); vise.set(null)">{{ x.sigle }}</button>
          }
        </div>
      </div>
    }
    <svg [attr.viewBox]="'0 0 ' + d.l + ' ' + d.h" role="group" [attr.aria-label]="choisi() ? 'Pays où ' + choisi()!.sigle + ' a des équivalents' : null">
      @for (b of branches(); track b.cle; let i = $index) {
        <a class="branche" [class.principale]="b.principale" routerLink="/equivalences" [queryParams]="{ cours: b.sigle, pays: b.pays }" [style.--i]="i" [style.--tour]="b.tour" [style.--n]="branches().length" (pointerenter)="vise.set(b.cle)" (pointerleave)="vise.set(null)" (focus)="vise.set(b.cle)" (blur)="vise.set(null)" animate.leave="sort">
          <path class="touche" [attr.d]="b.trace" />
          <path class="ligne" pathLength="1" [attr.d]="b.trace" [attr.stroke-width]="b.largeur" />
          <circle class="escale" [attr.cx]="d.fin" [attr.cy]="b.y" r="7" />
          <circle class="arret" [attr.cx]="d.fin" [attr.cy]="b.y" r="7" />
          <text [attr.x]="d.fin + 20" [attr.y]="b.y - 1">{{ b.nom }}</text>
          <text class="nombre" [attr.x]="d.fin + 20" [attr.y]="b.y + 15">{{ b.n }} cours</text>
        </a>
      }
      <!-- Après toutes les lignes, pour voler au-dessus ; avant la boîte du cours, pour en sortir. -->
      @for (b of branches(); track b.cle) {
        <g class="vol" [class.principale]="b.principale" [class.vise]="vise() === b.cle" [class.efface]="vise() && vise() !== b.cle" [style.--tour]="b.tour" [style.--n]="branches().length" aria-hidden="true" animate.leave="sort">
          <g class="avion" [style.offset-path]="b.vol">
            <g transform="rotate(41) scale(0.92) translate(-18 -15)">
              <path class="contour" d="M0 14L34 0L28 31L16 22L10 33L11 20Z" />
              <path d="M0 14L34 0L11 20Z" />
              <path class="pli" d="M34 0L11 20L10 33Z" />
              <path d="M34 0L16 22L28 31Z" />
            </g>
          </g>
        </g>
      }
      @if (choisi(); as c) {
        <rect class="gare" [attr.x]="d.gare" [attr.y]="d.h / 2 - quai() / 2" [attr.width]="d.centre - d.gare" [attr.height]="quai()" rx="8" />
        @for (s of [c.sigle]; track s) {
          <text class="sigle" [attr.x]="(d.gare + d.centre) / 2" [attr.y]="d.h / 2" animate.leave="sort">{{ s }}</text>
        }
      }
    </svg>
  `,
  styleUrl: './reseau.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reseau {
  private readonly donnees = inject(DonneesService);
  private readonly dossier = inject(DossierService);
  private readonly ecran = inject(EcranService);

  protected readonly dessin = computed(() => (this.ecran.telephone() ? ETROIT : this.ecran.portable() ? MOYEN : LARGE));
  private readonly index = lecture(
    () => 'equivalences',
    () => this.donnees.equivalences(),
  );
  /** Tes cours à faire en échange s'il y en a ; sinon ceux de la grille qui ont le plus d'équivalents. */
  protected readonly cours = computed(() => {
    const lies = (donneesDe(this.index()) ?? []).filter((c) => c.equivalents > 0).sort((a, b) => b.equivalents - a.equivalents);
    const miens = new Set(this.dossier.aComparer().map((c) => c.sigle));
    const choix = lies.filter((c) => miens.has(c.sigle));
    return (choix.length > 0 ? choix : lies.filter((c) => c.origine === 'grille')).slice(0, this.dessin().cours);
  });
  /** La ligne sous le pointeur ou au clavier : son avion part, les autres s'effacent. */
  protected readonly vise = signal<string | null>(null);
  protected readonly voulu = signal<string | null>(null);
  protected readonly choisi = computed(() => this.cours().find((c) => c.sigle === this.voulu()) ?? this.cours().at(0) ?? null);

  protected readonly branches = computed(() => {
    const c = this.choisi();
    const { h, centre, elan, fin, lignes, ecart, pas } = this.dessin();
    if (!c) return [];
    const pays = Object.entries(c.pays)
      .map(([code, [n]]) => ({ code, n }))
      .sort((a, b) => b.n - a.n)
      .slice(0, lignes);
    // La plus large au milieu, les autres de part et d'autre.
    const rangees = pays.reduce<typeof pays>((r, p, i) => (i % 2 ? [...r, p] : [p, ...r]), []);
    const n = rangees.length;
    const plus = pays[0]?.code;
    const premier = rangees.findIndex((p) => p.code === plus);
    // Les départs sautent d'une ligne à l'autre au lieu de descendre une à une ; le pays qui a le plus de cours ouvre le bal.
    const pasDeTour = n % 2 ? 2 : n - 1;
    const tour = (i: number): number => ((((i - premier) * pasDeTour) % n) + n) % n;
    return rangees.map(({ code, n: nombre }, i) => {
      const y0 = h / 2 + (i - (n - 1) / 2) * ecart;
      const y = n === 1 ? h / 2 : 30 + (i * (h - 60)) / (n - 1);
      // Les lignes du bord quittent le faisceau les premières : elles ne se croisent jamais.
      const rang = Math.min(i, n - 1 - i);
      const trace = tracerBranche(centre, y0, centre + elan + rang * pas, y, fin);
      return {
        cle: `${c.sigle}/${code}`,
        sigle: c.sigle,
        pays: code,
        nom: nomPays(code),
        n: nombre,
        y,
        largeur: Math.min(8, 3 + nombre / 3),
        trace,
        // L'avion part de sous la boîte du cours.
        vol: `path("${trace.replace(/^M\S+/, `M${centre - SOUS_LA_BOITE}`)}")`,
        principale: code === plus,
        tour: tour(i),
      };
    });
  });
  protected readonly quai = computed(() => Math.max(26, (this.branches().length - 1) * this.dessin().ecart + 26));
}
