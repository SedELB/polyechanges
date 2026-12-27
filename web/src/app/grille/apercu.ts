import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import type { Grille } from '@shared/mvp';
import { titreSection, trimestresDe } from './disposition';

/** Le nombre de cours par trimestre du dessin affiché avant tout choix. */
const FANTOME = [6, 6, 5, 5, 5, 6, 5, 4];

/** Un trimestre dessiné ; `ancien` est ce qui s'efface à la même place. */
interface Colonne {
  titre: string;
  ancien: string;
  tuiles: { texte: string; ancien: string; libre: boolean }[];
}

/** Une tuile est étroite : « Cours de concentration » s'y lit « Concentration ». */
const court = (titre: string): string => (/concentration/i.test(titre) ? 'Concentration' : /^Projet/.test(titre) ? 'Projet' : titre.replace(/^Cours (?:au|à|de) /, (m) => (m === 'Cours au ' ? 'Au ' : m === 'Cours à ' ? 'À ' : '')));

/**
 * La grille en miniature : une ligne par trimestre, une station par cours, en pointillé quand le cours reste à choisir.
 * Sans grille, les lignes attendent, en gris. Puis une vague passe : la ligne de chaque trimestre se trace, un train la descend, et les
 * stations s'allument avec leur sigle. D'un profil à l'autre, seul ce qui change bouge.
 */
@Component({
  selector: 'app-apercu-grille',
  template: `
    <div class="plan" [class.fantome]="!grille()" [attr.role]="grille() ? 'img' : null" [attr.aria-label]="grille() ? resume() : null" [attr.aria-hidden]="!grille()">
      @for (c of colonnes(); track $index) {
        <div class="colonne" [style.--c]="$index">
          @for (g of [grille()]; track g) {
            @if (g) {
              <i class="train"></i>
            }
          }
          <span class="titre releve">
            @for (x of [c.ancien + '>' + c.titre]; track x) {
              @if (c.ancien) {
                <span class="mot mot-part" aria-hidden="true">{{ c.ancien }}</span>
              }
              <span class="mot">{{ c.titre }}</span>
            }
          </span>
          @for (t of c.tuiles; track $index) {
            <span class="tuile releve" [class.libre]="t.libre" [style.--i]="$index">
              <!-- L'ancien sigle reste dans sa case jusqu'à ce que la vague amène le nouveau. -->
              @for (x of [t.ancien + '>' + t.texte]; track x) {
                @if (t.ancien) {
                  <span class="mot mot-part" aria-hidden="true">{{ t.ancien }}</span>
                }
                <span class="mot">{{ t.texte }}</span>
              }
            </span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .plan {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: var(--e3) var(--e1);
      align-items: start;
    }

    .colonne {
      --c: 0;

      position: relative;
      display: grid;
      align-content: start;
      gap: var(--e2);
      min-width: 0;
    }

    /* La ligne du trimestre : grise, puis tracée par-dessus quand la grille arrive. */
    .colonne::before,
    .colonne::after {
      content: '';
      position: absolute;
      top: var(--e2);
      bottom: var(--e2);
      left: calc(50% - 0.0625rem);
      width: 0.125rem;
      border-radius: var(--r-coche);
      background: var(--ligne);
    }

    .colonne::after {
      background: color-mix(in srgb, var(--primaire) 45%, var(--surface));
      transform-origin: top;
      transition: scale var(--d-trace) calc(var(--c) * 2 * var(--pas)) var(--course);
    }

    .fantome .colonne::after {
      scale: 1 0;
    }

    /* Le train : un éclat à la couleur de l'étape, qui descend avec le tracé. */
    .train {
      position: absolute;
      top: var(--e2);
      bottom: var(--e2);
      left: calc(50% - 0.125rem);
      width: 0.25rem;
      background: linear-gradient(transparent, var(--etape) 85%, transparent) 0 -40% / 100% 30% no-repeat;
      animation: roule var(--d-trace) calc(var(--c) * 2 * var(--pas)) var(--course) both;
      pointer-events: none;
    }

    @keyframes roule {
      from {
        background-position-y: -45%;
      }

      to {
        background-position-y: 145%;
      }
    }

    .titre {
      --rang: calc(var(--c) * 2);

      display: none;
      min-height: var(--e5);
      overflow: hidden;
      color: var(--secondaire);
      font-size: var(--t-petit);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* La vague : une colonne après l'autre, et de haut en bas avec le tracé. */
    .tuile {
      --i: 0;
      --rang: calc(var(--c) * 2 + var(--i) * 2.5);

      position: relative;
      z-index: 1;
      height: var(--e4);
      overflow: hidden;
      color: transparent;
      font-size: var(--t-petit);
      font-weight: 600;
      line-height: var(--e4);
      text-overflow: ellipsis;
      white-space: nowrap;
      animation: paraitre var(--d-moyen) calc(var(--rang) * var(--pas)) var(--entree) backwards;
    }

    .tuile::before {
      content: '';
      position: absolute;
      top: 0;
      left: calc(50% - var(--e2));
      width: var(--e4);
      height: var(--e4);
      border: 2px solid var(--primaire);
      border-radius: 50%;
      background: var(--fond);
      transition:
        border-color var(--d-long) calc(var(--rang) * var(--pas)) var(--entree),
        border-style var(--d-long) calc(var(--rang) * var(--pas)) allow-discrete;
    }

    .tuile.libre {
      font-weight: 400;
    }

    .tuile.libre::before {
      border: 2px dashed var(--contour);
    }

    .fantome .tuile::before {
      border-color: color-mix(in srgb, var(--contour) 45%, var(--surface));
    }

    @media (min-width: 64em) {
      .plan {
        gap: var(--e2);
      }

      .colonne {
        gap: var(--e4);
      }

      .colonne::before,
      .colonne::after,
      .train {
        top: var(--e7);
        left: 0.4375rem;
      }

      .train {
        left: 0.375rem;
      }

      .titre {
        display: grid;
      }

      .tuile {
        height: var(--e5);
        padding-left: var(--e5);
        color: var(--encre);
        line-height: var(--e5);
      }

      .tuile::before {
        top: var(--e1);
        left: 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApercuGrille {
  readonly grille = input<Grille | null>(null);

  /** Ce qui était écrit à la même place, si c'est autre chose maintenant. */
  protected readonly colonnes = linkedSignal<Grille | null, Colonne[]>({
    source: this.grille,
    computation: (g, avant) =>
      this.dessiner(g).map((c, i) => {
        const vieille = avant?.value[i];
        const ancien = (a: string | undefined, b: string): string => (a && a !== b ? a : '');
        return { ...c, ancien: ancien(vieille?.titre, c.titre), tuiles: c.tuiles.map((t, j) => ({ ...t, ancien: ancien(vieille?.tuiles[j]?.texte, t.texte) })) };
      }),
  });

  private dessiner(g: Grille | null): Colonne[] {
    if (!g) return FANTOME.map((n) => ({ titre: '', ancien: '', tuiles: Array.from({ length: n }, () => ({ texte: '', ancien: '', libre: false })) }));
    return trimestresDe(g).map((t) => ({
      titre: t.titre,
      ancien: '',
      tuiles: t.elements.map((e) => (e.cours ? { texte: e.cours.sigle, ancien: '', libre: false } : { texte: court(titreSection(e.emplacement.section)), ancien: '', libre: true })),
    }));
  }

  /** Le nombre de cours obligatoires et de places à remplir. */
  readonly nombres = computed(() => {
    const tuiles = this.grille() ? this.colonnes().flatMap((c) => c.tuiles) : [];
    return { obligatoires: tuiles.filter((t) => !t.libre).length, aChoisir: tuiles.filter((t) => t.libre).length };
  });
  protected readonly resume = computed(() => {
    const { obligatoires, aChoisir } = this.nombres();
    return `Aperçu de la grille : ${obligatoires} cours obligatoires, ${aChoisir} à choisir`;
  });
}
