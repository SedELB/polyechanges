import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { CoursHote } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { contient } from '../commun/texte';
import { langueDuCours, NIVEAU } from './paire';

/** Un cours qu'on peut prendre librement, et le cours de la grille dont il partage le domaine, s'il y en a un. */
export interface CoursLibre {
  hote: CoursHote;
  proche: string | null;
}

/** Une longue liste ne montre d'abord que ses premiers cours. */
const PREMIERS = 30;

/** Pour un cours libre : tous les cours de l'université parmi lesquels choisir, avec une recherche. */
@Component({
  selector: 'app-cours-libres',
  imports: [Icone],
  template: `
    @if (retenu(); as r) {
      <section class="choisi" aria-label="Ton cours libre">
        <p class="succes avec-icone"><app-icone nom="valide" [taille]="20" />Cours retenu</p>
        <p><strong>{{ r.code }}</strong> {{ r.titre }}</p>
        <button type="button" class="bouton" (click)="retenir.emit(r.id)">Enlever<span class="visuellement-cache"> {{ r.code }}</span></button>
      </section>
    }
    <div class="champ">
      <label for="recherche-libre">Code ou titre</label>
      <input id="recherche-libre" type="search" autocomplete="off" #r [value]="recherche()" (input)="chercher(r.value)" />
    </div>
    <p class="petit secondaire" role="status">{{ trouves().length }} cours</p>
    <ul>
      @for (x of visibles(); track x.hote.id) {
        @let c = x.hote;
        <li>
          <div>
            <p><strong>{{ c.code }}</strong> {{ c.titre }}</p>
            <p class="petit secondaire">
              {{ details(c) }}
              @if (c.lienDescription; as lien) {
                <a class="avec-icone" [href]="lien" target="_blank" rel="noopener"
                  >Description<app-icone nom="externe" [taille]="16" /><span class="visuellement-cache"> de {{ c.code }} (nouvel onglet)</span></a
                >
              }
            </p>
            @if (x.proche) {
              <p class="petit alerte">Même domaine que {{ x.proche }}, qui est dans ta grille</p>
            }
          </div>
          <button type="button" class="bouton" (click)="retenir.emit(c.id)">Retenir<span class="visuellement-cache"> {{ c.code }}</span></button>
        </li>
      } @empty {
        <li>Aucun cours ne répond à cette recherche.</li>
      }
    </ul>
    @if (trouves().length > visibles().length) {
      <button type="button" class="bouton" (click)="tout.set(true)">Voir les {{ trouves().length - visibles().length }} autres cours</button>
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: var(--e3);
      margin-top: var(--e4);
    }

    .choisi {
      display: grid;
      justify-items: start;
      gap: var(--e2);
      width: 100%;
      padding: var(--e4);
      border-radius: var(--r-bloc);
      background: color-mix(in srgb, var(--primaire) 10%, transparent);
    }

    .champ {
      width: 100%;
      max-width: 24rem;
    }

    ul {
      width: 100%;
      border-bottom: 1px solid var(--ligne);
    }

    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--e3);
      align-items: center;
      max-width: none;
      padding-block: var(--e3);
      border-top: 1px solid var(--ligne);
    }

    a {
      display: inline-flex;
      gap: var(--e1);
      margin-left: var(--e2);
      white-space: nowrap;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoursLibres {
  /** Les cours encore possibles, sans celui déjà retenu. */
  readonly cours = input.required<readonly CoursLibre[]>();
  readonly retenu = input<CoursHote | null>(null);
  /** `CoursHote.id` ; celui déjà retenu s'enlève. */
  readonly retenir = output<string>();

  protected readonly recherche = signal('');
  protected readonly tout = signal(false);
  protected readonly trouves = computed(() => this.cours().filter(({ hote: c }) => contient(`${c.code} ${c.titre} ${c.titreOriginal ?? ''}`, this.recherche())));
  protected readonly visibles = computed(() => (this.tout() ? this.trouves() : this.trouves().slice(0, PREMIERS)));

  protected chercher(texte: string): void {
    this.recherche.set(texte);
    this.tout.set(false);
  }

  /** « 3 crédits là-bas · Cycles supérieurs · Donné en anglais » */
  protected details(c: CoursHote): string {
    const langue = langueDuCours(c.langues);
    return [
      c.credits === null ? 'Crédits : Non disponible' : `${c.credits} crédit${c.credits >= 2 ? 's' : ''} là-bas`,
      c.niveau === 'cycles-superieurs' ? NIVEAU[c.niveau] : '',
      langue ? `Donné en ${langue}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
