import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessagesService } from '../commun/messages';
import { FichiersService } from '../demande/fichiers';
import { messageErreur } from './base';
import { CompteService } from './compte';

/** Dans « Mes informations » : se déconnecter, ou supprimer son compte. */
@Component({
  selector: 'app-depart',
  imports: [RouterLink],
  template: `
    <p class="petit secondaire">
      Connecté avec <strong>{{ compte.courriel() }}</strong>. <a routerLink="/confidentialite">Ce qui est gardé</a>
    </p>
    <div class="actions">
      <button type="button" class="bouton" (click)="demander(fenetreSortie)">Se déconnecter</button>
      <button type="button" class="bouton danger" (click)="demander(suppression)">Supprimer mon compte</button>
    </div>

    <dialog #fenetreSortie class="confirmation" aria-labelledby="t-sortie" closedby="any">
      <form method="dialog" (submit)="$event.preventDefault()">
        <h2 id="t-sortie">Te déconnecter&nbsp;?</h2>
        @if (bloque()) {
          <p role="alert">Tes derniers changements ne sont pas encore partis : pas de connexion Internet. Si tu pars maintenant, ils seront perdus.</p>
        } @else {
          <p>Ton plan reste dans ton compte. Il sera retiré de ce navigateur.</p>
        }
        @if (nombreFichiers(); as n) {
          <label class="coche">
            <input type="checkbox" [checked]="effacer()" (change)="effacer.set($any($event.target).checked)" />
            Effacer aussi {{ n > 1 ? 'mes ' + n + ' fichiers' : 'mon fichier' }} de ce navigateur
          </label>
          <p class="petit secondaire">Coche si d’autres personnes utilisent cet ordinateur. Tes fichiers ne sont nulle part ailleurs sur le site.</p>
        }
        <div class="actions">
          <button type="button" class="bouton" autofocus (click)="fenetreSortie.close()">Rester connecté</button>
          <button type="button" class="bouton" [class.danger]="bloque()" [disabled]="occupe()" (click)="sortir(fenetreSortie)">
            {{ occupe() ? 'Un instant…' : bloque() ? 'Partir quand même' : 'Se déconnecter' }}
          </button>
        </div>
      </form>
    </dialog>

    <dialog #suppression class="confirmation" aria-labelledby="t-suppression" closedby="any">
      <form method="dialog" novalidate (submit)="supprimer($event, suppression)">
        <h2 id="t-suppression">Supprimer ton compte&nbsp;?</h2>
        <p>{{ nombreDemandes() > 1 ? 'Tes ' + nombreDemandes() + ' demandes' : 'Ta demande' }}, tes coordonnées et tes fichiers seront effacés, ici et dans ton compte. Tu ne pourras pas revenir en arrière.</p>
        @if (compte.utilisateur()?.motDePasse) {
          <div class="champ">
            <label for="s-mot">Ton mot de passe</label>
            <input
              class="saisie"
              id="s-mot"
              type="password"
              autocomplete="current-password"
              [value]="motDePasse()"
              [attr.aria-invalid]="probleme() ? 'true' : null"
              aria-describedby="s-erreur"
              (input)="motDePasse.set($any($event.target).value)"
            />
          </div>
        } @else {
          <p>Google te demandera de choisir ton compte, pour être sûr que c’est toi.</p>
        }
        <p class="erreur" id="s-erreur" role="alert">{{ probleme() }}</p>
        <div class="actions">
          <button type="button" class="bouton" autofocus (click)="suppression.close()">Garder mon compte</button>
          <button class="bouton danger" [disabled]="occupe()">{{ occupe() ? 'Un instant…' : 'Tout supprimer' }}</button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--e3);
    }

    strong {
      overflow-wrap: anywhere;
    }

    .erreur:empty {
      display: none;
    }

    .bouton:disabled {
      opacity: 0.6;
      cursor: default;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Depart {
  protected readonly compte = inject(CompteService);
  private readonly fichiers = inject(FichiersService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);

  /** Demande tout de suite la confirmation : le menu mène ici. */
  readonly sortie = input(false);
  private readonly fenetreSortie = viewChild.required<ElementRef<HTMLDialogElement>>('fenetreSortie');

  protected readonly nombreFichiers = computed(() => Object.keys(this.fichiers.tous()).length);
  protected readonly nombreDemandes = computed(() => Object.keys(this.compte.demandes()).length);
  protected readonly occupe = signal(false);
  /** Vrai si des changements n'ont pas pu partir : il faut confirmer une deuxième fois. */
  protected readonly bloque = signal(false);
  protected readonly effacer = signal(false);
  protected readonly motDePasse = signal('');
  protected readonly probleme = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (!this.sortie()) return;
      untracked(() => this.demander(this.fenetreSortie().nativeElement));
      // L'adresse redevient simple : recharger la page ne repose pas la question.
      void this.router.navigate(['/moi'], { replaceUrl: true });
    });
  }

  protected demander(fenetre: HTMLDialogElement): void {
    this.bloque.set(false);
    this.effacer.set(false);
    this.motDePasse.set('');
    this.probleme.set(null);
    fenetre.showModal?.();
  }

  protected async sortir(fenetre: HTMLDialogElement): Promise<void> {
    this.occupe.set(true);
    const parti = await this.compte.deconnecter(this.effacer(), this.bloque()).finally(() => this.occupe.set(false));
    if (parti) await this.partir(fenetre, 'Tu es déconnecté');
    else this.bloque.set(true);
  }

  protected async supprimer(e: Event, fenetre: HTMLDialogElement): Promise<void> {
    e.preventDefault();
    if (this.occupe()) return;
    const avecMot = this.compte.utilisateur()?.motDePasse ?? false;
    if (avecMot && this.motDePasse() === '') {
      this.probleme.set('Écris ton mot de passe.');
      return;
    }
    this.occupe.set(true);
    this.probleme.set(null);
    try {
      await this.compte.supprimer(avecMot ? this.motDePasse() : null);
      await this.partir(fenetre, 'Ton compte est supprimé');
    } catch (erreur) {
      this.probleme.set(messageErreur(erreur));
    } finally {
      this.occupe.set(false);
    }
  }

  private async partir(fenetre: HTMLDialogElement, message: string): Promise<void> {
    fenetre.close();
    await this.router.navigate(['/']);
    this.messages.dire(message);
  }
}
