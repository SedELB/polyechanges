import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Grille } from '@shared/mvp';
import { titreSection, trimestresDe } from './disposition';

/** Le nombre de cours par trimestre du dessin affiché avant tout choix. */
const FANTOME = [6, 6, 5, 5, 5, 6, 5, 4];

/** Une tuile est étroite : « Cours de concentration » s'y lit « Concentration ». */
const court = (titre: string): string => (/concentration/i.test(titre) ? 'Concentration' : /^Projet/.test(titre) ? 'Projet' : titre.replace(/^Cours (?:au|à|de) /, (m) => (m === 'Cours au ' ? 'Au ' : m === 'Cours à ' ? 'À ' : '')));

/**
 * La grille en miniature : une ligne par trimestre, une station par cours, en pointillé quand le cours reste à choisir.
 * Elle se retrace à chaque profil ; sans grille, les lignes attendent, en gris.
 */
@Component({
  selector: 'app-apercu-grille',
  template: `
    <div class="plan" [class.fantome]="!grille()" [attr.role]="grille() ? 'img' : null" [attr.aria-label]="grille() ? resume() : null" [attr.aria-hidden]="!grille()">
      @for (c of colonnes(); track $index) {
        <div class="colonne" [style.--c]="$index">
          <span class="titre">{{ c.titre }}</span>
          @for (t of c.tuiles; track $index) {
            <span class="tuile" [class.libre]="t.libre" [style.--i]="$index">{{ t.texte }}</span>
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
      --trait: var(--primaire);

      position: relative;
      display: grid;
      align-content: start;
      gap: var(--e2);
      min-width: 0;
    }

    /* La ligne du trimestre, tracée de haut en bas derrière ses stations. */
    .colonne::before {
      content: '';
      position: absolute;
      top: var(--e2);
      bottom: var(--e2);
      left: calc(50% - 0.125rem);
      width: 0.25rem;
      border-radius: var(--r-coche);
      background: color-mix(in srgb, var(--trait) 40%, var(--surface));
      transform-origin: top;
      animation: descend var(--d-trace) calc(var(--c) * var(--pas)) var(--arrivee) backwards;
    }

    .titre {
      display: none;
      min-height: var(--e5);
      overflow: hidden;
      color: var(--secondaire);
      font-size: var(--t-petit);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .tuile {
      --i: 0;

      position: relative;
      height: var(--e4);
      overflow: hidden;
      color: transparent;
      font-size: var(--t-petit);
      font-weight: 600;
      line-height: var(--e4);
      text-overflow: ellipsis;
      white-space: nowrap;
      animation: paraitre var(--d-moyen) calc((var(--c) + var(--i) * 1.5) * var(--pas)) var(--entree) backwards;
    }

    .tuile::before {
      content: '';
      position: absolute;
      top: 0;
      left: calc(50% - var(--e2));
      width: var(--e4);
      height: var(--e4);
      border: 4px solid var(--trait);
      border-radius: 50%;
      background: var(--surface);
      animation: pose var(--d-ressort) calc((var(--c) + var(--i) * 1.5) * var(--pas)) var(--ressort) backwards;
    }

    .tuile.libre {
      font-weight: 400;
    }

    .tuile.libre::before {
      border: 2px dashed var(--echange);
    }

    .fantome .colonne {
      --trait: var(--contour);

      opacity: 0.45;
    }

    @media (min-width: 64em) {
      .plan {
        gap: var(--e2);
      }

      .colonne {
        gap: var(--e4);
      }

      .colonne::before {
        top: var(--e7);
        left: 0.375rem;
      }

      .titre {
        display: block;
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

  protected readonly colonnes = computed(() => {
    const g = this.grille();
    if (!g) return FANTOME.map((n) => ({ titre: '', tuiles: Array.from({ length: n }, () => ({ texte: '', libre: false })) }));
    return trimestresDe(g).map((t) => ({
      titre: t.titre,
      tuiles: t.elements.map((e) => (e.cours ? { texte: e.cours.sigle, libre: false } : { texte: court(titreSection(e.emplacement.section)), libre: true })),
    }));
  });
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
