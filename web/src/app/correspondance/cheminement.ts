import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcranService } from '../commun/ecran';
import { Icone } from '../commun/icone';
import { titreSection, trimestresDe } from '../grille/disposition';
import { DossierService } from '../parcours/dossier';

type Etat = 'fait' | 'retenu' | 'echange' | 'propose' | 'reste' | 'libre';

/** Replié ou non : le choix tient d'une université à l'autre, le temps de la visite. */
let ouvert: boolean | null = null;

/**
 * Toute la grille en petit, à l'étape des cours : ce qui est fait, ce qu'on part faire, et ce qui restera au retour. Un cours de
 * l'échange, ou un cours proposé ici, s'ouvre d'un clic.
 */
@Component({
  selector: 'app-cheminement',
  imports: [Icone, RouterLink],
  template: `
    <details class="carte" [open]="ouvertAuDepart" (toggle)="retenirEtat($event)">
      <summary>
        <span class="titre">Ton cheminement</span>
        <!-- La légende compte : chaque état avec ses crédits. -->
        <span class="legende petit">
          <span><i class="fait"></i>{{ credits().fait }} cr. faits</span>
          <span><i class="retenu"></i>{{ credits().echange }} cr. en échange</span>
          <span><i class="reste"></i>{{ credits().reste }} cr. au retour</span>
          @if (proposes().size > 0) {
            <span><i class="propose"></i>proposé ici</span>
          }
        </span>
      </summary>
      <div class="cadre" tabindex="0" role="region" aria-label="Ta grille, trimestre par trimestre">
        @for (t of colonnes(); track t.titre) {
          <section [attr.aria-label]="t.titre" [style.--c]="$index">
            <h3>{{ t.titre }}</h3>
            <ul>
              @for (c of t.cours; track c.cle) {
                <li [class]="c.etat" [class.ouvert]="c.sigle === ouvertSigle()">
                  <i>
                    @if (c.etat === 'fait' || c.etat === 'retenu') {
                      <app-icone nom="valide" [taille]="14" />
                    }
                  </i>
                  @if (c.etat === 'echange' || c.etat === 'retenu' || c.etat === 'propose') {
                    <a routerLink="." [queryParams]="{ cours: c.sigle }" [title]="c.titre">{{ c.sigle }}</a>
                  } @else {
                    <span [title]="c.titre">{{ c.sigle }}</span>
                  }
                  <span class="visuellement-cache">, {{ noms[c.etat] }}</span>
                </li>
              }
            </ul>
          </section>
        }
      </div>
    </details>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: var(--e5);
    }

    .carte {
      display: block;
      padding: var(--e1) var(--e4);
    }

    .carte[open] {
      padding-bottom: var(--e4);
    }

    summary {
      flex-wrap: wrap;
      gap: 0 var(--e2);
    }

    .legende {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--e4);
      margin-left: auto;
      font-weight: 400;
    }

    .legende span {
      display: inline-flex;
      align-items: center;
      gap: var(--e1);
    }

    .cadre {
      display: grid;
      grid-template-columns: repeat(8, minmax(7rem, 1fr));
      gap: var(--e3);
      /* Le texte caché reste dans le cadre qui défile. */
      position: relative;
      overflow-x: auto;
      scrollbar-width: thin;
    }

    section {
      --c: 0;

      animation: monte var(--d-long) calc(var(--c) * 2 * var(--pas)) var(--arrivee) backwards;
    }

    h3 {
      margin-bottom: var(--e1);
      color: var(--secondaire);
      font-size: var(--t-petit);
      font-weight: 600;
    }

    ul {
      display: grid;
    }

    li {
      display: flex;
      align-items: center;
      gap: var(--e2);
      max-width: none;
      min-height: var(--e5);
      padding-inline: 0 var(--e1);
      border-radius: var(--r-coche);
      color: var(--secondaire);
      font-size: var(--t-petit);
      line-height: 1.2;
      white-space: nowrap;
      transition: background var(--d-court) var(--entree);
    }

    i {
      flex: none;
      display: grid;
      place-items: center;
      width: 1.125rem;
      height: 1.125rem;
      border: 2px solid var(--contour);
      border-radius: 50%;
      background: var(--fond);
      color: var(--sur-primaire);
      transition:
        background var(--d-court) var(--entree),
        border-color var(--d-court) var(--entree);
    }

    .legende i {
      width: 0.75rem;
      height: 0.75rem;
    }

    .fait > i,
    i.fait {
      border-color: var(--primaire);
      background: var(--primaire);
    }

    .retenu > i,
    i.retenu {
      border-color: var(--action);
      background: var(--action);
      color: var(--sur-action);
    }

    .retenu > i {
      animation: pose var(--d-ressort) var(--ressort);
    }

    .echange > i {
      border-color: var(--echange);
    }

    :is(.echange, .retenu) a {
      color: var(--echange);
      font-weight: 700;
    }

    .propose > i,
    i.propose {
      border: 2px dashed var(--lien);
    }

    .libre > i {
      border-style: dashed;
    }

    li a::after {
      content: '';
      position: absolute;
      inset: 0;
    }

    li {
      position: relative;
    }

    li:has(a):hover {
      background: color-mix(in srgb, var(--encre) 7%, transparent);
    }

    /* Le cours qu'on regarde plus bas. */
    .ouvert {
      background: color-mix(in srgb, var(--etape) 22%, var(--fond));
    }

    @media (max-width: 47.99em) {
      .legende {
        margin: 0 0 var(--e2) var(--e5);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cheminement {
  private readonly dossier = inject(DossierService);

  /** Les cours de la grille recommandés dans cette université. */
  readonly proposes = input<ReadonlySet<string>>(new Set());
  readonly ouvertSigle = input<string | null>(null);

  protected readonly ouvertAuDepart = ouvert ?? !inject(EcranService).telephone();
  protected retenirEtat(e: Event): void {
    ouvert = (e.target as HTMLDetailsElement).open;
  }

  protected readonly noms: Record<Etat, string> = {
    fait: 'déjà complété',
    retenu: 'en échange, cours d’accueil retenu',
    echange: 'en échange, cours d’accueil à choisir',
    propose: 'proposé dans cette université',
    reste: 'à faire au retour',
    libre: 'à choisir',
  };

  protected readonly colonnes = computed(() => {
    const g = this.dossier.grille();
    if (!g) return [];
    const { dejaCompletes, aFaireEnEchange } = this.dossier.choix();
    const retenus = new Set(this.dossier.lignes().flatMap((l) => (l.retenu ? [l.cours.sigle] : [])));
    const etatDe = (s: string): Etat =>
      dejaCompletes.includes(s) ? 'fait' : retenus.has(s) ? 'retenu' : aFaireEnEchange.includes(s) ? 'echange' : this.proposes().has(s) ? 'propose' : 'reste';
    return trimestresDe(g).map((t) => ({
      titre: t.titre,
      cours: t.elements.map((e, i) =>
        e.cours
          ? { cle: e.cours.sigle, sigle: e.cours.sigle, titre: e.cours.titre, etat: etatDe(e.cours.sigle) }
          : { cle: `case ${i}`, sigle: titreSection(e.emplacement.section).replace('Cours de concentration', 'Concentration'), titre: e.emplacement.section.libelle, etat: 'libre' as const },
      ),
    }));
  });

  protected readonly credits = computed(() => {
    const total = this.dossier.grille() ? trimestresDe(this.dossier.grille()!).reduce((t, c) => t + c.credits, 0) : 0;
    const [fait, echange] = [this.dossier.creditsCompletes(), this.dossier.creditsEchange()];
    return { fait, echange, reste: Math.max(0, total - fait - echange) };
  });
}
