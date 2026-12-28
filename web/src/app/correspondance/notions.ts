import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { NotionVue } from '@shared/mvp';
import { Icone } from '../commun/icone';

type Notion = Pick<NotionVue, 'libelle' | 'trouvee'>;

/** « 6 notions sur 10 trouvées ». */
export function compteNotions(notions: readonly Notion[]): string {
  const n = notions.filter((x) => x.trouvee).length;
  const s = n > 1 ? 's' : '';
  return `${n} notion${s} sur ${notions.length} trouvée${s}`;
}

/**
 * Les trouvées d'abord, celles à vérifier à la fin. Dans chaque groupe, l'ordre reste celui de la description de Poly : il ne dit ni
 * importance ni progression, donc le mélange ne faisait que des trous. La bande et la ligne l'ont en commun, point pour point.
 */
const ranger = (notions: readonly Notion[]): Notion[] => [...notions.filter((n) => n.trouvee), ...notions.filter((n) => !n.trouvee)];

/**
 * Les notions du cours de Poly en une rangée de points, les pleins d'abord : deux cours se comparent d'un coup d'œil.
 * Plein : trouvée ; vide : à vérifier. Dans le `summary` d'un bloc `appDeplie`, elle devient la ligne (`Ligne`) à l'ouverture.
 */
@Component({
  selector: 'app-bande',
  template: `<span class="points" aria-hidden="true">@for (n of rangees(); track $index) {<i [class.a-verifier]="!n.trouvee"></i>}</span
    ><span class="compte-notions petit secondaire">{{ compte() }}</span>`,
  styles: `
    /* En ligne : le soulignement du titre survolé s'arrête au titre. */
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      width: 100%;
      align-items: center;
      gap: 0 var(--e3);
      padding-top: var(--e1);
    }

    .points {
      position: relative;
      display: inline-flex;
      gap: var(--e1);
    }

    i {
      width: 0.625rem;
      height: 0.625rem;
      border: 1px solid var(--primaire);
      border-radius: 50%;
      background: var(--primaire);
    }

    .a-verifier {
      border-color: var(--contour);
      background: var(--sol, var(--fond));
    }

    .compte-notions {
      font-weight: 400;
      white-space: nowrap;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bande {
  readonly notions = input.required<readonly Notion[]>();
  protected readonly rangees = computed(() => ranger(this.notions()));
  protected readonly compte = computed(() => compteNotions(this.notions()));
}

/** Les mêmes notions, nommées : une ligne et ses arrêts, serrés. En pointillé : à vérifier dans la description. */
@Component({
  selector: 'app-ligne',
  template: `<ol>
    @for (n of rangees(); track $index) {
      <li [class.a-verifier]="!n.trouvee">
        <i aria-hidden="true"></i><span class="nom">{{ n.libelle }}@if (!n.trouvee) {<span class="petit"> (à vérifier)</span>}</span>
      </li>
    }
  </ol>`,
  styles: `
    :host {
      display: block;
      padding-block: var(--e2);
    }

    li {
      position: relative;
      max-width: none;
      padding: 0 0 var(--e1) var(--e5);
      line-height: 1.25;
    }

    li:last-child {
      padding-bottom: 0;
    }

    li:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 0.3125rem;
      top: 0.625rem;
      bottom: -0.625rem;
      width: 2px;
      background: var(--primaire);
    }

    li.a-verifier:not(:last-child)::before,
    li:has(+ .a-verifier)::before {
      background: repeating-linear-gradient(var(--contour) 0 3px, transparent 3px 6px);
    }

    i {
      position: absolute;
      left: 0;
      top: 0.25rem;
      width: 0.75rem;
      height: 0.75rem;
      border: 2px solid var(--primaire);
      border-radius: 50%;
      background: var(--primaire);
    }

    .a-verifier i {
      border-color: var(--contour);
      background: var(--sol, var(--fond));
    }

    .a-verifier .nom {
      color: var(--secondaire);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ligne {
  readonly notions = input.required<readonly Notion[]>();
  protected readonly rangees = computed(() => ranger(this.notions()));
}

/** Le calcul soutient-il l'avis des juges ? Seulement pour une équivalence élevée ou moyenne. */
@Component({
  selector: 'app-surete',
  imports: [Icone],
  template: `@if (moinsSur()) {
      <p class="alerte avec-icone"><app-icone nom="alerte" [taille]="20" />Moins sûr : le calcul ne le confirme pas. Lis la description.</p>
    } @else {
      <p class="succes avec-icone"><app-icone nom="valide" [taille]="20" />Les lectures et le calcul sont d’accord.</p>
    }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Surete {
  readonly moinsSur = input<boolean | undefined>(false);
}
