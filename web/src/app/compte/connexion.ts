import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessagesService } from '../commun/messages';
import { ParcoursService } from '../parcours/parcours';
import { type BaseComptes, messageErreur } from './base';
import { CompteService } from './compte';

type Mode = 'connexion' | 'creation' | 'oubli';
type Champ = 'courriel' | 'motDePasse';

/** Même minimum que la règle de mot de passe du projet Firebase. */
const MOT_DE_PASSE_MIN = 12;

const TITRES: Record<Mode, string> = { connexion: 'Se connecter', creation: 'Créer un compte', oubli: 'Choisir un nouveau mot de passe' };

/** Se connecter, créer un compte, confirmer son courriel, et dire quoi faire du plan de ce navigateur. */
@Component({
  selector: 'app-connexion',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './connexion.html',
  styleUrl: './connexion.css',
  host: { '(document:visibilitychange)': 'revenir()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Connexion {
  protected readonly compte = inject(CompteService);
  protected readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly racine = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly min = MOT_DE_PASSE_MIN;
  protected readonly mode = signal<Mode>('connexion');
  protected readonly courriel = signal('');
  protected readonly motDePasse = signal('');
  protected readonly occupe = signal(false);
  /** Ce qui n'a pas marché. */
  protected readonly probleme = signal<string | null>(null);
  protected readonly lienEnvoye = signal(false);
  /** Les champs déjà quittés : une erreur ne se montre pas avant. */
  private readonly quittes = signal<ReadonlySet<Champ>>(new Set());

  protected readonly ecran = computed(() => {
    if (this.compte.planARanger()) return 'ranger';
    if (this.compte.illisible()) return 'illisible';
    if (this.compte.aConfirmer()) return 'confirmer';
    if (this.compte.utilisateur()) return 'chargement';
    return 'formulaire';
  });
  protected readonly titre = computed(() => {
    switch (this.ecran()) {
      case 'ranger':
        return 'Que faire du plan de ce navigateur\u00a0?';
      case 'illisible':
        return 'Tes demandes ne s’ouvrent pas';
      case 'confirmer':
        return 'Confirme ton courriel';
      case 'chargement':
        return 'On ouvre tes demandes';
      default:
        return TITRES[this.mode()];
    }
  });
  protected readonly nombreCours = computed(() => this.parcours.choix().aFaireEnEchange.length);

  protected readonly erreurs = computed<Record<Champ, string | null>>(() => ({
    courriel: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.courriel().trim()) ? null : 'Écris ton courriel au complet, comme prenom.nom@polymtl.ca.',
    motDePasse:
      this.mode() === 'oubli'
        ? null
        : this.motDePasse() === ''
          ? 'Écris ton mot de passe.'
          : this.mode() === 'creation' && this.motDePasse().length < MOT_DE_PASSE_MIN
            ? `Il manque ${MOT_DE_PASSE_MIN - this.motDePasse().length} caractère${MOT_DE_PASSE_MIN - this.motDePasse().length > 1 ? 's' : ''} : ${MOT_DE_PASSE_MIN} au moins.`
            : null,
  }));

  constructor() {
    // Firebase se télécharge ici : la fenêtre de Google s'ouvre ensuite dès le clic, sans être bloquée.
    void this.compte.ouvrir().catch(() => undefined);
    effect(() => {
      if (this.compte.ouvert()) untracked(() => void this.router.navigate(['/demandes'], { replaceUrl: true }));
    });
    let premier = true;
    effect(() => {
      this.titre();
      // L'écran change sans changer de page : le focus va au nouveau titre.
      if (!premier) setTimeout(() => this.racine.nativeElement.querySelector<HTMLElement>('h1')?.focus());
      premier = false;
    });
  }

  protected erreur(champ: Champ): string | null {
    return this.quittes().has(champ) ? this.erreurs()[champ] : null;
  }

  /** Un champ vide qu'on traverse n'est pas une erreur : l'envoi le dira. */
  protected quitter(champ: Champ): void {
    if (this[champ]() !== '') this.quittes.update((q) => new Set([...q, champ]));
  }

  protected changerMode(mode: Mode): void {
    this.mode.set(mode);
    this.motDePasse.set('');
    this.quittes.set(new Set());
    this.probleme.set(null);
    this.lienEnvoye.set(false);
  }

  protected async envoyer(e: Event): Promise<void> {
    e.preventDefault();
    this.quittes.set(new Set(['courriel', 'motDePasse']));
    if (Object.values(this.erreurs()).some(Boolean)) {
      setTimeout(() => this.racine.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const courriel = this.courriel().trim();
    const mode = this.mode();
    await this.tenter(async (base) => {
      if (mode === 'oubli') {
        await base.oublier(courriel);
        this.lienEnvoye.set(true);
      } else {
        await (mode === 'creation' ? base.creer(courriel, this.motDePasse()) : base.connecter(courriel, this.motDePasse()));
        this.motDePasse.set('');
      }
    });
  }

  protected google(): Promise<void> {
    return this.tenter((base) => base.connecterGoogle());
  }

  protected verifier(): Promise<void> {
    return this.tenter(async () => {
      if (!(await this.compte.verifierConfirmation())) this.probleme.set('Ce courriel n’est pas encore confirmé. Ouvre le lien reçu, puis réessaie.');
    });
  }

  protected renvoyer(): Promise<void> {
    return this.tenter(async (base) => {
      await base.renvoyerConfirmation();
      this.messages.dire('Nouveau courriel envoyé');
    });
  }

  protected changerDeCompte(): Promise<void> {
    return this.tenter(() => this.compte.changerDeCompte());
  }

  protected reessayer(): Promise<void> {
    return this.tenter(() => this.compte.reessayer());
  }

  /** De retour dans l'onglet après avoir ouvert le lien reçu : pas besoin de cliquer. */
  protected revenir(): void {
    if (document.visibilityState === 'visible' && this.compte.aConfirmer()) void this.compte.verifierConfirmation().catch(() => undefined);
  }

  private async tenter(faire: (base: BaseComptes) => Promise<unknown>): Promise<void> {
    if (this.occupe()) return;
    this.occupe.set(true);
    this.probleme.set(null);
    try {
      await faire(await this.compte.ouvrir());
    } catch (e) {
      this.probleme.set(messageErreur(e));
    } finally {
      this.occupe.set(false);
    }
  }
}
