import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { MessagesService } from '../commun/messages';
import { Suite } from '../commun/suite';
import { decoder } from '../demande/partage';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Un plan reçu par lien : on voit ce qu'il contient avant de l'ouvrir, et rien ne change sans un clic. */
@Component({
  selector: 'app-partage',
  imports: [RouterLink, Suite],
  template: `
    <div class="page">
      @if (plan(); as p) {
        <div class="intro">
          <div>
            <h1>Un plan d’échange partagé</h1>
            <p class="secondaire">{{ nom() }}</p>
          </div>
        </div>
        <section class="carte" aria-labelledby="cours">
          <h2 id="cours">Cours en échange</h2>
          <ul>
            @for (s of p.aFaireEnEchange; track s) {
              <li>
                <strong>{{ s }}</strong> <span>{{ p.retenus[s] ? 'par ' + p.retenus[s] : 'pas encore choisi' }}</span>
              </li>
            }
          </ul>
        </section>
        @if (remplace()) {
          <p>Il prendra la place de tes cours en échange et de ton université. Tes cours complétés et tes coordonnées restent.</p>
        }
      } @else {
        <div class="vide">
          <h1>Ce lien est incomplet</h1>
          <p>Demande à la personne de le copier au complet, puis ouvre-le à nouveau.</p>
          <a class="bouton principal" routerLink="/">Aller à l’accueil</a>
        </div>
      }
    </div>
    @if (plan()) {
      <app-suite [agit]="true" libelle="Ouvrir ce plan" (action)="ouvrir()">
        @if (remplace()) {
          <a routerLink="/bilan">Garder le mien</a>
        }
      </app-suite>
    }
  `,
  styles: `
    section {
      margin-bottom: var(--e5);
    }

    ul {
      display: grid;
      gap: var(--e3);
    }

    li {
      display: grid;
      grid-template-columns: minmax(6rem, max-content) minmax(0, 1fr);
      gap: var(--e4);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapePartage {
  private readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly code = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('plan'))), { initialValue: null });

  protected readonly plan = computed(() => decoder(this.code() ?? ''));
  protected readonly nom = computed(() => {
    const u = this.dossier.universites().find((x) => x.id === this.plan()?.universite);
    return u ? `${u.nom}, ${nomPays(u.pays)}` : 'Université : Non disponible';
  });
  protected readonly remplace = computed(() => this.parcours.choix().aFaireEnEchange.length > 0 || this.parcours.universite() !== null);

  constructor() {
    this.dossier.demanderUniversites();
  }

  protected ouvrir(): void {
    const plan = this.plan();
    if (!plan) return;
    const avant = this.parcours.photo();
    this.parcours.ouvrirPlan(plan);
    this.messages.dire('Plan ouvert', () => this.parcours.restaurer(avant));
    void this.router.navigateByUrl('/bilan');
  }
}
