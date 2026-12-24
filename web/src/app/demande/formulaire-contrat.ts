import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { MAX_HORS_GENIE, REGLES_CONTRAT, TRIMESTRES } from '@shared/mvp';
import { SourceLien } from '../commun/source';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { type ChampRequis, type Contrat, erreurs, UNITES } from './contrat';
import type { Demande, NatureLibre } from './demande';

type Coordonnee = 'nom' | 'prenom' | 'matricule' | 'courriel';

const COORDONNEES: readonly { cle: Coordonnee; libelle: string; type: 'text' | 'email'; auto: string; clavier: string }[] = [
  { cle: 'nom', libelle: 'Nom', type: 'text', auto: 'family-name', clavier: 'text' },
  { cle: 'prenom', libelle: 'Prénom', type: 'text', auto: 'given-name', clavier: 'text' },
  { cle: 'matricule', libelle: 'Matricule', type: 'text', auto: 'off', clavier: 'numeric' },
  { cle: 'courriel', libelle: 'Courriel', type: 'email', auto: 'email', clavier: 'email' },
];

/** Ce que l'étudiant écrit lui-même au contrat. Chaque réponse est gardée tout de suite, dans son navigateur. */
@Component({
  selector: 'app-formulaire-contrat',
  imports: [SourceLien],
  template: `
    @if (universites().length > 1) {
      <div class="champ">
        <label for="c-universite">Université</label>
        <select id="c-universite" (change)="parcours.choisirUniversite($any($event.target).value)">
          @for (u of universites(); track u.id) {
            <option [value]="u.id" [selected]="u.id === parcours.universite()">{{ u.nom }}</option>
          }
        </select>
      </div>
    }
    @for (c of coordonnees; track c.cle) {
      <div class="champ">
        <label [for]="'c-' + c.cle">{{ c.libelle }}</label>
        <input
          class="saisie"
          [id]="'c-' + c.cle"
          [type]="c.type"
          [attr.autocomplete]="c.auto"
          [attr.inputmode]="c.clavier"
          [value]="parcours.demande()[c.cle]"
          [attr.aria-invalid]="erreur(c.cle) ? 'true' : null"
          [attr.aria-describedby]="erreur(c.cle) ? 'e-' + c.cle : null"
          (input)="ecrire(c.cle, $any($event.target).value)"
          (blur)="quitter(c.cle)"
        />
        @if (erreur(c.cle); as e) {
          <p class="petit erreur" [id]="'e-' + c.cle">{{ e }}</p>
        }
      </div>
    }
    <div class="champ">
      <label for="c-trimestre">Trimestre</label>
      <select id="c-trimestre" (change)="parcours.majDemande({ trimestre: $any($event.target).value })">
        @for (t of trimestres; track t.id) {
          <option [value]="t.id" [selected]="t.id === contrat().trimestre.id">{{ t.libelle }}</option>
        }
      </select>
    </div>
    @for (l of libres(); track l.cle) {
      <div class="champ">
        <label [for]="'c-nature-' + $index">Genre de {{ l.hote.sigle || l.hote.titre }}</label>
        <select
          [id]="'c-nature-' + $index"
          [attr.aria-invalid]="natureManque(l.cle) ? 'true' : null"
          [attr.aria-describedby]="natureManque(l.cle) ? 'e-nature-' + $index + ' a-nature' : 'a-nature'"
          (change)="nature(l.cle, $any($event.target).value)"
        >
          <option value="" [selected]="!parcours.demande().natures[l.cle]">À choisir</option>
          <option value="hors-genie" [selected]="parcours.demande().natures[l.cle] === 'hors-genie'">Hors génie</option>
          <option value="orientation" [selected]="parcours.demande().natures[l.cle] === 'orientation'">Génie ou informatique</option>
        </select>
        @if (natureManque(l.cle)) {
          <p class="petit erreur" [id]="'e-nature-' + $index">{{ lues().nature }}</p>
        }
      </div>
    }
    @if (libres().length > 0) {
      <p class="petit secondaire" id="a-nature">
        Les deux peuvent compter dans tes crédits au choix, si la personne responsable des échanges est d’accord. Hors génie (langue, gestion, histoire…) : {{ maxHorsGenie }} crédits au plus.
        <app-source [source]="regleHorsGenie.source" libelle="Guide des contrats" />
      </p>
    }
    @if (orientation()) {
      <div class="champ">
        <label for="c-sigle">Sigle de ton programme</label>
        <input
          class="saisie"
          id="c-sigle"
          type="text"
          autocomplete="off"
          maxlength="4"
          aria-describedby="a-sigle"
          [value]="parcours.demande().sigleProgramme"
          (input)="parcours.majDemande({ sigleProgramme: $any($event.target).value })"
        />
        <p class="petit secondaire" id="a-sigle">
          Il remplace « ING » dans « ING500x ». <app-source [source]="regleOrientation.source" libelle="Guide des contrats" />
        </p>
      </div>
    }
    @for (l of sansUnites(); track l.cle) {
      <div class="champ">
        <label [for]="'c-unites-' + $index">{{ l.hote.sigle || l.hote.titre }}, nombre de {{ contrat().unite === 'ECTS' ? 'crédits ECTS' : contrat().unite + 's' }}</label>
        <input
          class="saisie"
          [id]="'c-unites-' + $index"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          [attr.aria-describedby]="'a-unites-' + $index"
          [value]="parcours.demande().credits[l.cle] || ''"
          (input)="credits(l.cle, $any($event.target).value)"
        />
        <p class="petit secondaire" [id]="'a-unites-' + $index">
          Non disponible sur le site. @if (l.hote.lien; as lien) {<a [href]="lien" target="_blank" rel="noopener">Page du cours<span class="visuellement-cache"> (nouvel onglet)</span></a>}
        </p>
      </div>
    }
    <div class="champ">
      <label for="c-unite">Unité des crédits là-bas</label>
      <select id="c-unite" (change)="unite($any($event.target).value)">
        @for (u of unites; track u) {
          <option [value]="u" [selected]="u === contrat().unite">{{ u }}</option>
        }
      </select>
    </div>
    <p class="petit secondaire">Tes coordonnées restent dans ce navigateur.</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--e4);
      align-content: start;
    }

    .champ {
      gap: var(--e1);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormulaireContrat {
  protected readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly racine = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly contrat = input.required<Contrat>();

  protected readonly coordonnees = COORDONNEES;
  protected readonly trimestres = TRIMESTRES;
  protected readonly unites = UNITES;
  protected readonly maxHorsGenie = MAX_HORS_GENIE;
  protected readonly regleHorsGenie = REGLES_CONTRAT.horsGenie;
  protected readonly regleOrientation = REGLES_CONTRAT.orientation;

  /** Les champs déjà quittés : une erreur ne se montre pas avant. */
  private readonly quittes = signal<ReadonlySet<ChampRequis>>(new Set());
  protected readonly lues = computed(() => erreurs(this.contrat()));

  protected readonly universites = computed(() => {
    const ids = this.parcours.universitesRetenues();
    return this.dossier.universites().filter((u) => ids.includes(u.id));
  });
  protected readonly libres = computed(() => this.contrat().lignes.filter((l) => l.libre));
  protected readonly orientation = computed(() => this.libres().some((l) => this.parcours.demande().natures[l.cle] === 'orientation'));
  /** Les cours dont l'université ne publie pas les crédits : le champ reste là une fois rempli. */
  protected readonly sansUnites = computed(() => {
    const hotes = this.dossier.coursHotes();
    const publies = new Set(this.dossier.lignes().flatMap((l) => (l.retenu && hotes.get(l.retenu.coursHote)?.credits != null ? [l.retenu.coursHote] : [])));
    return this.contrat().lignes.filter((l) => !l.dejaCompte && !publies.has(l.cle.slice(l.cle.indexOf('/') + 1)));
  });

  protected erreur(champ: ChampRequis): string | null {
    return this.quittes().has(champ) ? (this.lues()[champ] ?? null) : null;
  }

  protected natureManque(cle: string): boolean {
    return this.quittes().has('nature') && !this.parcours.demande().natures[cle];
  }

  protected ecrire(champ: Coordonnee, valeur: string): void {
    this.parcours.majDemande({ [champ]: valeur });
  }

  protected quitter(champ: ChampRequis): void {
    this.quittes.update((q) => new Set([...q, champ]));
  }

  protected nature(cle: string, valeur: NatureLibre | ''): void {
    const { [cle]: _avant, ...autres } = this.parcours.demande().natures;
    this.parcours.majDemande({ natures: valeur ? { ...autres, [cle]: valeur } : autres } satisfies Partial<Demande>);
  }

  protected credits(cle: string, valeur: string): void {
    this.parcours.majDemande({ credits: { ...this.parcours.demande().credits, [cle]: valeur } });
  }

  protected unite(valeur: string): void {
    const u = this.parcours.universite();
    if (u) this.parcours.majDemande({ unites: { ...this.parcours.demande().unites, [u]: valeur } });
  }

  /** Montre toutes les erreurs et place le curseur sur la première. */
  montrerErreurs(): void {
    this.quittes.set(new Set(['nom', 'prenom', 'matricule', 'courriel', 'nature']));
    setTimeout(() => this.racine.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }
}
