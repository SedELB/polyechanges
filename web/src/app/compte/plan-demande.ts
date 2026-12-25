import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TRIMESTRES } from '@shared/mvp';
import { Icone } from '../commun/icone';
import { aujourdhui, enClair } from '../commun/jour';
import { MessagesService } from '../commun/messages';
import { DossierService, nomPays } from '../parcours/dossier';
import { RANGS } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { CompteService } from './compte';
import { type DemandeGardee, essayees, MAX_CHOIX, periodeDe } from './modele';

/** Les branches : de la ligne vers chaque destination (au milieu de sa rangée), puis de chaque destination vers la ligne. */
const HAUTEURS = [50, 150, 250];
const ALLER = HAUTEURS.map((y) => `M0 150H20C60 150 40 ${y} 100 ${y}`);
const RETOUR = HAUTEURS.map((y) => `M0 ${y}C60 ${y} 40 150 80 150H100`);

/** Une demande dessinée comme une ligne de métro : trois arrêts, une branche par destination, puis le contrat à faire approuver. */
@Component({
  selector: 'app-plan-demande',
  imports: [Icone, RouterLink],
  template: `
    <div class="plan" [class.choisie]="prise() !== null">
      <ol class="arrets">
        @for (a of arrets(); track a.titre) {
          <li [class.fait]="a.fait" [class.ici]="a.ici">
            <div>
              <strong>{{ a.titre }}</strong>
              <span class="petit secondaire">{{ a.date }}</span>
              @if (a.fait) {
                <span class="visuellement-cache">(fait)</span>
              }
            </div>
          </li>
        }
      </ol>
      <svg class="branches" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
        @for (t of aller; track t) {
          <path [attr.d]="t" />
        }
        <path class="allume" [attr.d]="prise() === null ? null : aller[prise()!]" />
      </svg>
      <ol class="destinations" aria-label="Tes choix, en ordre">
        @for (d of destinations(); track d.id) {
          <li [class.prise]="prise() === $index" [class.ecartee]="prise() !== null && prise() !== $index">
            <div class="carte">
              <span class="num">{{ $index + 1 }}</span>
              <div class="quoi">
                <a routerLink="/correspondance" (click)="parcours.choisirUniversite(d.id)">{{ d.nom }}</a>
                <span class="petit secondaire">{{ d.detail }}</span>
                @if (prise() === $index) {
                  <span class="petit succes">Place obtenue</span>
                } @else if (modifiable()) {
                  <button type="button" class="bouton-lien petit" [attr.aria-label]="'Retirer ' + d.nom + ' de tes choix'" (click)="retirer($index)">Retirer</button>
                }
              </div>
              @if (modifiable() && destinations().length > 1) {
                <div class="ordre">
                  <button type="button" class="bouton icone" [disabled]="$first" [attr.data-monter]="d.id" [attr.aria-label]="'Monter ' + d.nom" (click)="deplacer($index, -1)">
                    <app-icone nom="gauche" [taille]="20" />
                  </button>
                  <button type="button" class="bouton icone" [disabled]="$last" [attr.data-descendre]="d.id" [attr.aria-label]="'Descendre ' + d.nom" (click)="deplacer($index, 1)">
                    <app-icone nom="droite" [taille]="20" />
                  </button>
                </div>
              }
            </div>
          </li>
        }
        @for (r of libres(); track r) {
          <li class="libre">
            <div class="carte">
              <span class="num">{{ r + 1 }}</span>
              @if (modifiable()) {
                <button type="button" class="bouton-lien" (click)="ajouter()">Ajouter un {{ rang[r] }} choix</button>
              } @else {
                <span class="secondaire">Pas de {{ rang[r] }} choix</span>
              }
            </div>
          </li>
        }
      </ol>
      <svg class="branches" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
        @for (t of retour; track t) {
          <path [attr.d]="t" />
        }
        <path class="allume" [attr.d]="prise() === null ? null : retour[prise()!]" />
      </svg>
      <div class="arrivee" [class.fait]="demande().etape === 'approuvee'" [class.ici]="demande().etape === 'place'">
        <div>
          <strong>Faire approuver</strong>
          <span class="petit secondaire">Avant le {{ enClair(trimestre().contratAvant) }}</span>
          @if (demande().etape === 'approuvee') {
            <span class="visuellement-cache">(fait)</span>
          }
        </div>
      </div>
    </div>

    @if (autres().length > 0) {
      <section aria-labelledby="autres">
        <h2 id="autres">Autres universités essayées</h2>
        <ul class="autres">
          @for (a of autres(); track a.id) {
            <li>
              <span><strong>{{ a.nom }}</strong> <span class="petit secondaire">{{ a.detail }}</span></span>
              @if (modifiable() && destinations().length < max) {
                <button type="button" class="bouton-lien" [attr.aria-label]="'Ajouter ' + a.nom + ' à mes choix'" (click)="remettre(a.id, a.nom)">Ajouter à mes choix</button>
              }
            </li>
          }
        </ul>
        @if (modifiable() && destinations().length === max) {
          <p class="petit secondaire">Poly accepte trois choix au plus : retires-en un pour en ajouter un autre.</p>
        }
      </section>
    }
  `,
  styleUrl: './plan-demande.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanDemande {
  readonly demande = input.required<DemandeGardee>();

  private readonly compte = inject(CompteService);
  private readonly dossier = inject(DossierService);
  protected readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);
  private readonly racine = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly rang = RANGS;
  protected readonly aller = ALLER;
  protected readonly retour = RETOUR;
  protected readonly max = MAX_CHOIX;
  protected readonly enClair = enClair;
  private readonly jour = aujourdhui();

  /** Une fois déposée, la demande est celle que Poly a reçue. */
  protected readonly modifiable = computed(() => this.demande().etape === 'preparation');
  protected readonly trimestre = computed(() => TRIMESTRES.find((t) => t.id === this.demande().trimestre) ?? TRIMESTRES[0]);
  protected readonly destinations = computed(() => this.demande().choix.map((id) => this.decrire(id)));
  protected readonly libres = computed(() => Array.from({ length: MAX_CHOIX }, (_, i) => i).slice(this.demande().choix.length));
  protected readonly autres = computed(() => {
    const { plan, choix } = this.demande();
    return essayees(this.parcours.profil(), plan)
      .filter((id) => !choix.includes(id))
      .map((id) => this.decrire(id));
  });
  /** Le rang de la destination obtenue. */
  protected readonly prise = computed(() => {
    const i = this.demande().choix.indexOf(this.demande().prise ?? '');
    return i < 0 ? null : i;
  });

  protected readonly arrets = computed(() => {
    const { etape, deposeLe } = this.demande();
    const periode = periodeDe(this.demande(), this.jour);
    // 0 : à préparer ; 2 : déposée ; 3 : réponse reçue.
    const fini = etape === 'preparation' ? 0 : etape === 'deposee' ? 2 : 3;
    const dates = [
      periode ? `D’ici au ${enClair(this.jour < periode.du ? periode.du : periode.au)}` : 'Dépôt terminé',
      deposeLe ? `Noté le ${enClair(deposeLe)}` : periode ? majuscule(periode.libelle) : 'Dépôt terminé',
      etape === 'refusee' ? 'Pas de place cette fois' : periode ? majuscule(periode.places) : 'Non disponible',
    ];
    return ['Préparer', 'Déposer', 'Recevoir une place'].map((titre, i) => ({ titre, date: dates[i], fait: i < fini && !(i === 2 && etape === 'refusee'), ici: i === fini }));
  });

  constructor() {
    this.dossier.demanderUniversites();
  }

  private decrire(id: string) {
    const u = this.dossier.universites().find((x) => x.id === id);
    const retenus = this.demande().plan.retenus[`${this.parcours.cleGrille()}/${id}`] ?? {};
    const cours = this.dossier.enEchange().filter((c) => retenus[c.sigle]);
    const credits = cours.reduce((t, c) => t + (c.credits ?? 0), 0);
    const combien = cours.length === 0 ? 'Aucun cours choisi' : `${cours.length} cours, ${credits} crédits`;
    return { id, nom: u?.nom ?? id, detail: u ? `${nomPays(u.pays)}. ${combien}` : combien };
  }

  protected deplacer(i: number, pas: -1 | 1): void {
    const choix = [...this.demande().choix];
    const [id] = choix.splice(i, 1);
    choix.splice(i + pas, 0, id);
    const annuler = this.compte.suivre({ choix });
    this.messages.dire(`${this.decrire(id).nom} : choix ${i + pas + 1}`, annuler);
    // La carte a bougé : le focus la suit, sur l'autre flèche si elle est au bout.
    afterNextRender(
      () => {
        const [voulu, autre] = pas < 0 ? ['monter', 'descendre'] : ['descendre', 'monter'];
        const bouton = (sens: string) => [...this.racine.nativeElement.querySelectorAll<HTMLButtonElement>(`[data-${sens}]`)].find((b) => b.dataset[sens] === id && !b.disabled);
        (bouton(voulu) ?? bouton(autre))?.focus();
      },
      { injector: this.injecteur },
    );
  }

  protected retirer(i: number): void {
    const { choix } = this.demande();
    const { nom } = this.decrire(choix[i]);
    this.messages.dire(`${nom} retirée de tes choix`, this.compte.suivre({ choix: choix.filter((_, k) => k !== i) }));
  }

  protected remettre(id: string, nom: string): void {
    this.messages.dire(`${nom} ajoutée à tes choix`, this.compte.suivre({ choix: [...this.demande().choix, id] }));
  }

  ajouter(): void {
    this.compte.attendreUnChoix();
    void this.router.navigate(['/universite']);
  }
}

const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
