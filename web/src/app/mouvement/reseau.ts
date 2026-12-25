import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcranService } from '../commun/ecran';
import { donneesDe, lecture } from '../commun/lecture';
import { Bulle } from '../commun/bulle';
import { DonneesService } from '../donnees/donnees';
import { DossierService, nomPays } from '../parcours/dossier';

/** Le dessin, en unités du SVG : large à côté du titre, étroit sur téléphone. */
const LARGE = { l: 720, h: 420, centre: 118, fin: 548, lignes: 7, ecart: 9, pas: 20, cours: 5 };
const ETROIT = { l: 358, h: 300, centre: 66, fin: 238, lignes: 5, ecart: 8, pas: 10, cours: 3 };
const RAYON = 12;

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
 */
@Component({
  selector: 'app-reseau',
  imports: [Bulle, RouterLink],
  template: `
    @let d = dessin();
    @if (choisi(); as c) {
      <div class="cours" role="group" aria-label="Voir les équivalents d’un cours">
        @for (x of cours(); track x.sigle) {
          <button type="button" [attr.aria-pressed]="x.sigle === c.sigle" [appBulle]="x.titre" (click)="voulu.set(x.sigle)">{{ x.sigle }}</button>
        }
      </div>
    }
    <svg [attr.viewBox]="'0 0 ' + d.l + ' ' + d.h" role="group" [attr.aria-label]="choisi() ? 'Pays où ' + choisi()!.sigle + ' a des équivalents' : null">
      <path class="poly" pathLength="1" [attr.d]="'M0 ' + d.h / 2 + 'H' + d.centre" />
      @for (b of branches(); track b.cle; let i = $index) {
        <a class="branche" routerLink="/equivalences" [queryParams]="{ cours: b.sigle, pays: b.pays }" [style.--i]="i" animate.leave="sort">
          <path class="touche" [attr.d]="b.trace" />
          <path class="ligne" pathLength="1" [attr.d]="b.trace" [attr.stroke-width]="b.largeur" />
          <rect class="train" x="-12" y="-5" width="24" height="10" rx="5" [style.offset-path]="'path(&quot;' + b.trace + '&quot;)'" />
          <circle class="arret" [attr.cx]="d.fin" [attr.cy]="b.y" r="9" />
          <text [attr.x]="d.fin + 20" [attr.y]="b.y - 1">{{ b.nom }}</text>
          <text class="nombre" [attr.x]="d.fin + 20" [attr.y]="b.y + 15">{{ b.n }} cours</text>
        </a>
      }
      <rect class="quai" [attr.x]="d.centre - 13" [attr.y]="d.h / 2 - quai() / 2" width="26" [attr.height]="quai()" rx="13" />
      @if (choisi(); as c) {
        @for (s of [c.sigle]; track s) {
          <text class="sigle" [class.dessus]="telephone()" [attr.x]="telephone() ? 0 : d.centre - 24" [attr.y]="telephone() ? (d.h - quai()) / 2 - 14 : d.h / 2 - 16" animate.leave="sort">{{ s }}</text>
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
  protected readonly telephone = inject(EcranService).telephone;

  protected readonly dessin = computed(() => (this.telephone() ? ETROIT : LARGE));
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
  protected readonly voulu = signal<string | null>(null);
  protected readonly choisi = computed(() => this.cours().find((c) => c.sigle === this.voulu()) ?? this.cours().at(0) ?? null);

  protected readonly branches = computed(() => {
    const c = this.choisi();
    const { h, centre, fin, lignes, ecart, pas } = this.dessin();
    if (!c) return [];
    const pays = Object.entries(c.pays)
      .map(([code, [n]]) => ({ code, n }))
      .sort((a, b) => b.n - a.n)
      .slice(0, lignes);
    // La plus large au milieu, les autres de part et d'autre.
    const rangees = pays.reduce<typeof pays>((r, p, i) => (i % 2 ? [...r, p] : [p, ...r]), []);
    const n = rangees.length;
    return rangees.map(({ code, n: nombre }, i) => {
      const y0 = h / 2 + (i - (n - 1) / 2) * ecart;
      const y = n === 1 ? h / 2 : 30 + (i * (h - 60)) / (n - 1);
      // Les lignes du bord quittent le faisceau les premières : elles ne se croisent jamais.
      const rang = Math.min(i, n - 1 - i);
      return {
        cle: `${c.sigle}/${code}`,
        sigle: c.sigle,
        pays: code,
        nom: nomPays(code),
        n: nombre,
        y,
        largeur: Math.min(8, 3 + nombre / 3),
        trace: tracerBranche(centre, y0, centre + 34 + rang * pas, y, fin),
      };
    });
  });
  protected readonly quai = computed(() => Math.max(26, (this.branches().length - 1) * this.dessin().ecart + 26));
}
