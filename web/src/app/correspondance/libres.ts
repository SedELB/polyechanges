import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { CoursHote, CoursOffert, FichierCoursLibres, Saison } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import { contient } from '../commun/texte';
import { languesOffertes, langueDuCours, NIVEAU } from './paire';
import { type Sujet, sujetDe, SUJETS } from './sujets';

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

/** L'ordre de la liste. Sans choix, celui de la page : ce que tu peux suivre d'abord. */
const TRIS = [
  { id: '', nom: 'Conseillés d’abord' },
  { id: 'sujet', nom: 'Sujet' },
  { id: 'titre', nom: 'Titre' },
  { id: 'code', nom: 'Code' },
  { id: 'credits', nom: 'Crédits' },
] as const;
type Tri = (typeof TRIS)[number]['id'];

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
    @if (sujets().length > 1) {
      <fieldset class="sujets">
        <legend>Sujet</legend>
        <button type="button" [attr.aria-pressed]="sujet() === null" (click)="parSujet(null)">Tous <span>{{ cours().length }}</span></button>
        @for (s of sujets(); track s.nom) {
          <button type="button" [attr.aria-pressed]="sujet() === s.nom" (click)="parSujet(s.nom)">{{ s.nom }} <span>{{ s.n }}</span></button>
        }
      </fieldset>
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
      @if (saisons().length > 1) {
        <div class="champ">
          <label for="saison-libre">Donné</label>
          <select id="saison-libre" #q (change)="parSaison(q.value)">
            <option value="">Toute l’année</option>
            @for (x of saisons(); track x) {
              <option [value]="x" [selected]="x === saison()">{{ x === 'automne' ? 'À l’automne' : 'Au printemps' }}</option>
            }
          </select>
        </div>
      }
      <div class="champ">
        <label for="tri-libre">Trier par</label>
        <select id="tri-libre" #t (change)="trier(t.value)">
          @for (x of tris; track x.id) {
            <option [value]="x.id" [selected]="x.id === tri()">{{ x.nom }}</option>
          }
        </select>
      </div>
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
        @if (tri() === 'sujet' && sujetDe(x.departement) !== sujetDe(visibles()[$index - 1]?.departement ?? null, $first)) {
          <li class="titre-sujet"><h3>{{ sujetDe(x.departement) }}</h3></li>
        }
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
        <li>Aucun cours trouvé.{{ offre() ? ' Essaie en anglais.' : '' }}</li>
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

    .sujets {
      display: flex;
      flex-wrap: wrap;
      gap: var(--e2);
      margin: 0;
      padding: 0;
      border: 0;
    }

    .sujets legend {
      margin-bottom: var(--e2);
      padding: 0;
      font-weight: 600;
    }

    .sujets button {
      min-height: var(--cible);
      padding-inline: var(--e4);
      border: 1px solid var(--contour);
      border-radius: var(--r-controle);
      background: var(--surface);
      cursor: pointer;
      transition:
        background var(--d-court) var(--entree),
        border-color var(--d-court) var(--entree),
        color var(--d-court) var(--entree);
    }

    .sujets button:hover {
      border-color: var(--primaire);
    }

    .sujets span {
      color: var(--secondaire);
      font-size: var(--t-petit);
    }

    .sujets [aria-pressed='true'] {
      border-color: var(--primaire);
      background: var(--primaire);
      color: var(--sur-primaire);
    }

    .sujets [aria-pressed='true'] span {
      color: inherit;
    }

    /* Au téléphone, les sujets tiennent sur une ligne qui glisse du doigt. */
    @media (max-width: 47.99em) {
      .sujets {
        flex-wrap: nowrap;
        width: 100%;
        min-width: 0;
        overflow-x: auto;
        padding-bottom: var(--e2);
      }

      .sujets button {
        flex: none;
      }
    }

    .titre-sujet {
      padding-top: var(--e5);
      border-top: 0;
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
  protected readonly sujet = signal<Sujet | null>(null);
  protected readonly saison = signal<Saison | ''>('');
  protected readonly tri = signal<Tri>('');
  protected readonly tris = TRIS;
  /** Les sujets de cette université, et combien de cours chacun. */
  protected readonly sujets = computed(() => {
    if (!this.offre()) return [];
    const nombres = new Map<Sujet, number>();
    for (const c of this.cours()) nombres.set(sujetDe(c.departement), (nombres.get(sujetDe(c.departement)) ?? 0) + 1);
    return SUJETS.flatMap((nom) => (nombres.has(nom) ? [{ nom, n: nombres.get(nom)! }] : []));
  });
  /** Les départements du sujet choisi, ou tous. */
  protected readonly departements = computed(() => {
    if (!this.offre()) return [];
    const noms = new Set(this.cours().flatMap((c) => (this.duSujet(c) ? (c.departement ?? []) : [])));
    return [...noms].sort((a, b) => a.localeCompare(b, 'en'));
  });
  protected readonly saisons = computed(() => {
    const lues = new Set(this.cours().flatMap((c) => c.offert?.saisons ?? []));
    return (['automne', 'printemps'] as const).filter((s) => lues.has(s));
  });
  protected readonly limite = signal(PREMIERS);
  protected readonly trouves = computed(() => {
    const saison = this.saison();
    const trouves = this.cours().filter(
      (c) =>
        this.duSujet(c) &&
        (!this.departement() || c.departement === this.departement()) &&
        (!saison || !!c.offert?.saisons.includes(saison)) &&
        contient(`${c.hote.code} ${c.hote.titre} ${c.hote.titreOriginal ?? ''}`, this.recherche()),
    );
    const ordre = this.ordre();
    return ordre ? trouves.sort(ordre) : trouves;
  });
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

  /** Un sujet a ses propres départements : celui d'avant ne s'applique plus. */
  protected parSujet(sujet: Sujet | null): void {
    this.sujet.set(sujet);
    this.filtrer('');
  }

  protected parSaison(saison: string): void {
    this.saison.set(this.saisons().find((s) => s === saison) ?? '');
    this.limite.set(PREMIERS);
  }

  protected trier(tri: string): void {
    this.tri.set(TRIS.find((t) => t.id === tri)?.id ?? '');
    this.limite.set(PREMIERS);
  }

  /** Le sujet d'une ligne ; rien pour la ligne d'avant la première, qui prend donc toujours son titre. */
  protected sujetDe(departement: string | null, aucune = false): Sujet | null {
    return aucune ? null : sujetDe(departement);
  }

  private duSujet(c: CoursLibre): boolean {
    return this.sujet() === null || sujetDe(c.departement) === this.sujet();
  }

  private ordre(): ((a: CoursLibre, b: CoursLibre) => number) | null {
    const titre = (a: CoursLibre, b: CoursLibre): number => a.hote.titre.localeCompare(b.hote.titre, 'fr');
    const rang = (c: CoursLibre): number => SUJETS.indexOf(sujetDe(c.departement));
    const ordres: Record<Tri, ((a: CoursLibre, b: CoursLibre) => number) | null> = {
      '': null,
      sujet: (a, b) => rang(a) - rang(b),
      titre,
      code: (a, b) => a.hote.code.localeCompare(b.hote.code, 'en', { numeric: true }),
      credits: (a, b) => (b.hote.credits ?? -1) - (a.hote.credits ?? -1) || titre(a, b),
    };
    return ordres[this.tri()];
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
