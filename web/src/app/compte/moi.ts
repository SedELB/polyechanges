import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Coordonnees } from '../demande/coordonnees';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { MouvementService } from '../mouvement/mouvement';
import { type Theme, ThemeService } from '../theme/theme';
import { CompteService } from './compte';
import { Depart } from './depart';
import { Etudes } from './etudes';
import { COULEURS, IdentiteService } from './identite';
import { Rond } from './rond';

/** Ce que le site sait de l'étudiant, et ses réglages. Chaque changement est gardé tout de suite. */
@Component({
  selector: 'app-moi',
  imports: [Coordonnees, Depart, Etudes, Rond, RouterLink],
  template: `
    <div class="page">
      <div class="qui banniere">
        <app-rond [grand]="true" />
        <div>
          <h1>Mes informations</h1>
          <p class="petit secondaire" role="status">{{ garde() }}</p>
        </div>
        @if (plan(); as p) {
          <a class="bouton" [routerLink]="p">Revenir à mon plan</a>
        }
      </div>
      <div class="cartes cascade">
        <section class="carte" aria-labelledby="t-coordonnees">
          <div class="entete">
            <h2 id="t-coordonnees">Coordonnées</h2>
            <p class="secondaire">Elles remplissent ton contrat d’études.</p>
          </div>
          <app-coordonnees [facultatif]="true" />
        </section>
        <section class="carte" aria-labelledby="t-etudes">
          <h2 id="t-etudes">Études</h2>
          @if (dossier.programme()) {
            <dl app-etudes></dl>
            <p class="petit secondaire">Pour changer, passe par l’étape Profil.</p>
          } @else {
            <p class="secondaire">Ton programme et tes choix s’afficheront ici une fois l’étape Profil remplie.</p>
          }
        </section>
        <section class="carte" aria-labelledby="t-apparence">
          <h2 id="t-apparence">Apparence</h2>
          <div class="reglages">
            <div class="champ">
              <label for="m-theme">Thème</label>
              <select id="m-theme" (change)="themes.choisir($any($event.target).value || null)">
                @for (t of choixTheme; track t.nom) {
                  <option [value]="t.id ?? ''" [selected]="t.id === themes.prefere()">{{ t.nom }}</option>
                }
              </select>
            </div>
            <div class="champ">
              <label for="m-mouvement">Animations</label>
              <select id="m-mouvement" (change)="choisirMouvement($any($event.target).value)">
                @for (m of choixMouvement; track m.nom) {
                  <option [value]="m.id" [selected]="m.anime === mouvement.prefere()">{{ m.nom }}</option>
                }
              </select>
            </div>
          </div>
          <fieldset>
            <legend>Ma couleur</legend>
            @for (c of couleurs; track c.id) {
              <label [attr.data-couleur]="c.id">
                <input type="radio" name="couleur" [value]="c.id" [checked]="c.id === identite.couleur()" (change)="identite.colorer(c.id)" />
                <span class="visuellement-cache">{{ c.nom }}</span>
              </label>
            }
          </fieldset>
        </section>
        @if (compte.possible) {
          <section class="carte" aria-labelledby="t-compte">
            <h2 id="t-compte">Compte</h2>
            @if (compte.ouvert()) {
              <app-depart [sortie]="sortie()" />
            } @else {
              <p>Avec un compte, tu retrouves ton plan partout.</p>
              <div class="actions"><a class="bouton" routerLink="/connexion">Se connecter</a></div>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: `
    .page {
      display: grid;
      gap: var(--e5);
      padding-block: 0 var(--e7);
    }

    .qui {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--e4);
    }

    .qui .bouton {
      margin-left: auto;
    }

    /* Le rond se détache de la bannière, même à sa couleur. */
    .qui app-rond {
      box-shadow: 0 0 0 3px var(--fond);
    }

    .cartes {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--e5);
    }

    .entete {
      display: grid;
      gap: var(--e1);
    }

    .reglages {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      gap: var(--e4);
    }

    .carte {
      align-content: start;
    }

    @media (min-width: 64em) {
      .cartes {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: var(--e3);
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }

    legend {
      margin-bottom: var(--e2);
      padding: 0;
      font-weight: 600;
    }

    fieldset label {
      display: grid;
      place-items: center;
      width: var(--cible);
      height: var(--cible);
      border: 3px solid transparent;
      border-radius: 50%;
      background: var(--rond) content-box;
      padding: var(--e1);
      cursor: pointer;
      transition: border-color var(--d-court) var(--entree);
    }

    fieldset label:hover {
      border-color: var(--contour);
    }

    fieldset label:has(:checked) {
      border-color: var(--encre);
    }

    fieldset label:has(:focus-visible) {
      outline: 3px solid var(--primaire);
      outline-offset: 2px;
    }

    fieldset input {
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Moi {
  protected readonly compte = inject(CompteService);
  protected readonly dossier = inject(DossierService);
  protected readonly identite = inject(IdentiteService);
  protected readonly themes = inject(ThemeService);
  protected readonly mouvement = inject(MouvementService);
  protected readonly choixMouvement = [
    { id: 'oui', anime: true, nom: 'Toujours' },
    { id: 'non', anime: false, nom: 'Jamais' },
    { id: 'appareil', anime: null, nom: 'Comme mon appareil' },
  ] as const;
  protected readonly couleurs = COULEURS;
  protected readonly choixTheme: readonly { id: Theme | null; nom: string }[] = [
    { id: null, nom: 'Comme mon appareil' },
    { id: 'clair', nom: 'Clair' },
    { id: 'sombre', nom: 'Sombre' },
  ];

  protected readonly garde = computed(() => {
    if (!this.compte.ouvert()) return 'Gardé dans ce navigateur';
    return { fait: 'Gardé dans ton compte', 'en-cours': 'Enregistrement…', 'plus-tard': 'Pas de connexion : gardé ici, envoyé plus tard' }[this.compte.enregistrement()];
  });
  /** « Se déconnecter », dans le menu, mène ici et ouvre la question. */
  protected readonly sortie = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.has('sortie'))), { initialValue: false });

  /** La dernière étape ouverte : les réglages ne sont qu'un détour. */
  private readonly guide = inject(GuideService);
  private readonly routeur = inject(Router);
  protected readonly plan = computed(() => {
    const etape = this.guide.reprise();
    return etape && this.routeur.parseUrl(etape);
  });

  constructor() {
    if (this.guide.choix().length > 0) this.dossier.demanderUniversites();
  }

  protected choisirMouvement(id: string): void {
    this.mouvement.choisir(this.choixMouvement.find((m) => m.id === id)?.anime ?? null);
  }
}
