import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { CoursHote, CoursOffert, FichierCoursLibres, Saison } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import { contient } from '../commun/texte';
import { languesOffertes, langueDuCours, NIVEAU } from './paire';

/** Un cours qu'on peut prendre librement, et le cours de la grille dont il partage le domaine, s'il y en a un. */
export interface CoursLibre {
  hote: CoursHote;
  proche: string | null;
  /** Ce qu'en dit la liste officielle, si l'université la publie et que le cours y est. */
  offert: CoursOffert | null;
  departement: string | null;
}

/** Une longue liste ne montre d'abord que ses premiers cours, puis une suite à la fois. */
const PREMIERS = 30;
const SUITE = 100;

/** « 2026-1 », « 2026-3 », ou l'année entière : « 2026-2027 ». */
const nomSession = (s: string): string =>
  s.endsWith('-1') ? `printemps ${s.slice(0, 4)}` : s.endsWith('-3') ? `automne ${s.slice(0, 4)}` : `année ${s}`;

const SAISONS: Record<Saison, string> = { printemps: 'au printemps', automne: 'à l’automne' };

/** Pour un cours libre : tous les cours de l'université parmi lesquels choisir, avec une recherche. */
@Component({
  selector: 'app-cours-libres',
  imports: [Icone, SourceLien],
  template: `
    @if (retenu(); as r) {
      <section class="choisi" aria-label="Ton cours libre">
        <p class="succes avec-icone"><app-icone nom="valide" [taille]="20" />Cours retenu</p>
        <p><strong>{{ r.code }}</strong> {{ r.titre }}</p>
        @if (r.credits !== null && r.credits < 3) {
          <p class="petit alerte">{{ credits(r) }}, pour une case de 3 crédits&nbsp;: vérifie avec Poly.</p>
        }
        <button type="button" class="bouton" (click)="retenir.emit(r.id)">Enlever<span class="visuellement-cache"> {{ r.code }}</span></button>
      </section>
    }
    <div class="filtres">
      <div class="champ">
        <label for="recherche-libre">Code ou titre</label>
        <input id="recherche-libre" type="search" autocomplete="off" #r [value]="recherche()" (input)="chercher(r.value)" />
      </div>
      @if (departements().length > 1) {
        <div class="champ">
          <label for="departement-libre">Département</label>
          <select id="departement-libre" #s (change)="filtrer(s.value)">
            <option value="">Tous</option>
            @for (d of departements(); track d) {
              <option [value]="d" [selected]="d === departement()">{{ d }}</option>
            }
          </select>
        </div>
      }
    </div>
    <p class="petit secondaire compte">
      <span role="status">{{ trouves().length }} cours</span>
      @if (offre(); as o) {
        <app-source [source]="o.source" [libelle]="'Liste officielle\u00a0: ' + sessions()" />
      }
    </p>
    <ul>
      @for (x of visibles(); track x.hote.id) {
        @let c = x.hote;
        <li>
          <div>
            <p><strong>{{ c.code }}</strong> {{ c.titre }}</p>
            <p class="petit secondaire">
              {{ details(x) }}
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
        <li>Aucun cours ne répond à cette recherche.{{ offre() ? ' Les titres sont ceux de la liste officielle, souvent en anglais.' : '' }}</li>
      }
    </ul>
    @if (trouves().length > visibles().length) {
      <button type="button" class="bouton" (click)="limite.set(limite() + suite())">Voir {{ suite() < reste() ? '' : 'les ' }}{{ suite() }} autres cours</button>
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
      animation: monte var(--d-long) var(--arrivee);
    }

    .filtres {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: var(--e3);
      width: 100%;
    }

    .champ {
      max-width: 24rem;
    }

    .compte {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--e4);
      align-items: baseline;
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
      transition: background var(--d-court) var(--entree);
    }

    li:hover {
      background: color-mix(in srgb, var(--encre) 4%, transparent);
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
  /** La liste officielle de toute l'université, si elle la publie. */
  readonly offre = input<FichierCoursLibres | null>(null);
  /** `CoursHote.id` ; celui déjà retenu s'enlève. */
  readonly retenir = output<string>();

  protected readonly recherche = signal('');
  protected readonly departement = signal('');
  protected readonly departements = computed(() =>
    this.offre() ? [...new Set(this.cours().flatMap((c) => c.departement ?? []))].sort((a, b) => a.localeCompare(b, 'en')) : [],
  );
  protected readonly limite = signal(PREMIERS);
  protected readonly trouves = computed(() =>
    this.cours().filter(
      ({ hote: c, departement }) =>
        (!this.departement() || departement === this.departement()) && contient(`${c.code} ${c.titre} ${c.titreOriginal ?? ''}`, this.recherche()),
    ),
  );
  protected readonly visibles = computed(() => this.trouves().slice(0, this.limite()));
  protected readonly reste = computed(() => this.trouves().length - this.visibles().length);
  protected readonly suite = computed(() => Math.min(SUITE, this.reste()));
  /** « printemps 2026, automne 2026 », ou « année 2026-2027 » */
  protected readonly sessions = computed(() =>
    this.offre()?.sessions.map(nomSession).join(', '),
  );

  /** L'université annonce aussi des cours en français. */
  private readonly enFrancais = computed(() => this.offre()?.departements.some((d) => d.cours.some((c) => c.francais)) ?? false);

  protected chercher(texte: string): void {
    this.recherche.set(texte);
    this.limite.set(PREMIERS);
  }

  protected filtrer(departement: string): void {
    this.departement.set(departement);
    this.limite.set(PREMIERS);
  }

  protected readonly credits = (c: CoursHote): string => `${c.credits} crédit${(c.credits ?? 0) >= 2 ? 's' : ''} là-bas`;

  /** « 3 crédits là-bas · Donné en anglais, à l’automne » */
  protected details({ hote: c, offert }: CoursLibre): string {
    const langues = offert ? languesOffertes(offert) : (c.langues ?? []);
    const langue = langues.length ? `en ${langueDuCours(langues)}` : '';
    const saisons = offert?.saisons.map((s) => SAISONS[s]).join(' et ') ?? '';
    return [
      c.credits === null ? 'Crédits : Non disponible' : this.credits(c),
      c.niveau === 'cycles-superieurs' ? (offert ? 'Cycles supérieurs, ouvert au bac' : NIVEAU[c.niveau]) : '',
      langue || saisons ? `Donné ${[langue, saisons].filter(Boolean).join(', ')}` : '',
      offert && !langue ? `Pas annoncé en anglais${this.enFrancais() ? ' ni en français' : ''}` : '',
      offert && !saisons ? 'Saison : Non disponible' : '',
      this.offre() && !offert ? 'Absent de la liste officielle' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
