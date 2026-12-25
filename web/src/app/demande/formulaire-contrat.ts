import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { MAX_HORS_GENIE, REGLES_CONTRAT, TRIMESTRES } from '@shared/mvp';
import { SourceLien } from '../commun/source';
import { CompteService } from '../compte/compte';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { type Contrat, erreurs } from './contrat';
import { Coordonnees } from './coordonnees';
import type { Demande, NatureLibre } from './demande';

/** Ce que l'étudiant écrit lui-même au contrat. Chaque réponse est gardée tout de suite, dans son navigateur. */
@Component({
  selector: 'app-formulaire-contrat',
  imports: [Coordonnees, SourceLien],
  template: `
    <app-coordonnees />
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
        Hors génie (langue, gestion, histoire…) : {{ maxHorsGenie }} crédits au plus.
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
        <label [for]="'c-unites-' + $index">{{ contrat().unite === 'ECTS' ? 'Crédits ECTS' : 'Crédits' }} de {{ l.hote.sigle || l.hote.titre }} (facultatif)</label>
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
Poly les demande au contrat, mais {{ contrat().universite }} ne les publie pas pour ce cours. Demande-les là-bas, ou laisse vide.
          @if (l.hote.lien; as lien) {<a [href]="lien" target="_blank" rel="noopener">Page du cours<span class="visuellement-cache"> (nouvel onglet)</span></a>}
        </p>
      </div>
    }
    <p class="petit secondaire">{{ compte.ouvert() ? 'Gardé dans ton compte.' : 'Gardé dans ce navigateur.' }}</p>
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
  protected readonly compte = inject(CompteService);
  private readonly dossier = inject(DossierService);
  private readonly racine = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly contrat = input.required<Contrat>();

  protected readonly trimestres = TRIMESTRES;
  protected readonly maxHorsGenie = MAX_HORS_GENIE;
  protected readonly regleHorsGenie = REGLES_CONTRAT.horsGenie;
  protected readonly regleOrientation = REGLES_CONTRAT.orientation;

  private readonly coordonnees = viewChild.required(Coordonnees);
  /** Vrai après un téléchargement refusé : les genres de cours manquants se montrent. */
  private readonly demande = signal(false);
  protected readonly lues = computed(() => erreurs(this.contrat()));

  protected readonly libres = computed(() => this.contrat().lignes.filter((l) => l.libre));
  protected readonly orientation = computed(() => this.libres().some((l) => this.parcours.demande().natures[l.cle] === 'orientation'));
  /** Les cours dont l'université ne publie pas les crédits : le champ reste là une fois rempli. */
  protected readonly sansUnites = computed(() => {
    const hotes = this.dossier.coursHotes();
    const publies = new Set(this.dossier.lignes().flatMap((l) => (l.retenu && hotes.get(l.retenu.coursHote)?.credits != null ? [l.retenu.coursHote] : [])));
    return this.contrat().lignes.filter((l) => !l.dejaCompte && !publies.has(l.cle.slice(l.cle.indexOf('/') + 1)));
  });

  protected natureManque(cle: string): boolean {
    return this.demande() && !this.parcours.demande().natures[cle];
  }

  protected nature(cle: string, valeur: NatureLibre | ''): void {
    const { [cle]: _avant, ...autres } = this.parcours.demande().natures;
    this.parcours.majDemande({ natures: valeur ? { ...autres, [cle]: valeur } : autres } satisfies Partial<Demande>);
  }

  protected credits(cle: string, valeur: string): void {
    this.parcours.majDemande({ credits: { ...this.parcours.demande().credits, [cle]: valeur } });
  }

  /** Montre toutes les erreurs et place le curseur sur la première. */
  montrerErreurs(): void {
    this.demande.set(true);
    this.coordonnees().montrerErreurs();
    setTimeout(() => this.racine.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }
}
