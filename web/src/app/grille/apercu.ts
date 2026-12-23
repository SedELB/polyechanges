import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Grille } from '@shared/mvp';
import { titreSection, trimestresDe } from './disposition';

/** Le nombre de cours par trimestre du dessin affiché avant tout choix. */
const FANTOME = [6, 6, 5, 5, 5, 6, 5, 4];

/** Une tuile est étroite : « Cours de concentration » s'y lit « Concentration ». */
const court = (titre: string): string => (/concentration/i.test(titre) ? 'Concentration' : /^Projet/.test(titre) ? 'Projet' : titre.replace(/^Cours (?:au|à|de) /, (m) => (m === 'Cours au ' ? 'Au ' : m === 'Cours à ' ? 'À ' : '')));

/** La grille en miniature : un bloc par cours, les blocs à choisir en pointillé ; un dessin vide sans grille. */
@Component({
  selector: 'app-apercu-grille',
  template: `
    <div class="plan" [class.fantome]="!grille()" [attr.role]="grille() ? 'img' : null" [attr.aria-label]="grille() ? resume() : null" [attr.aria-hidden]="!grille()">
      @for (c of colonnes(); track $index) {
        <div class="colonne">
          <span class="titre">{{ c.titre }}</span>
          @for (t of c.tuiles; track $index) {
            <span class="tuile" [class.libre]="t.libre" [style.animation-delay.ms]="$index * 20">{{ t.texte }}</span>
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
      gap: var(--e1);
    }

    .colonne {
      display: grid;
      align-content: start;
      gap: var(--e1);
      min-width: 0;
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
      height: var(--e4);
      overflow: hidden;
      border: 1px solid var(--primaire);
      border-radius: var(--e1);
      background: color-mix(in srgb, var(--primaire) 12%, var(--surface));
      color: transparent;
      font-size: var(--t-petit);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
      animation: pose var(--d-moyen) var(--entree) backwards;
    }

    .tuile.libre {
      border: 1px dashed var(--echange);
      background: var(--echange-fond);
      font-weight: 400;
    }

    .fantome .tuile {
      border-color: var(--ligne);
      background: none;
    }

    @media (min-width: 64em) {
      .plan,
      .colonne {
        gap: var(--e2);
      }

      .titre {
        display: block;
      }

      .tuile {
        height: var(--e6);
        padding-inline: var(--e1);
        border-radius: var(--e2);
        color: var(--encre);
        line-height: 1.875rem;
      }
    }

    @keyframes pose {
      from {
        opacity: 0;
        transform: translateY(-0.5rem);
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
