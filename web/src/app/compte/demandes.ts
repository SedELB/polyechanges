import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { PREPARER, TRIMESTRES } from '@shared/mvp';
import { aujourdhui, enClair } from '../commun/jour';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { CompteService } from './compte';
import { Depart } from './depart';
import { type DemandeGardee, enOrdre, MAX_CHOIX, MAX_DEMANDES, periodeDe, titres } from './modele';
import { PlanDemande } from './plan-demande';

interface Geste {
  libelle: string;
  faire: () => void;
}

/** Toutes les demandes de l'étudiant, une à la fois, et ce qu'il reste à faire pour chacune. */
@Component({
  selector: 'app-demandes',
  imports: [Depart, PlanDemande, SourceLien],
  templateUrl: './demandes.html',
  styleUrl: './demandes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Demandes {
  protected readonly compte = inject(CompteService);
  protected readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly messages = inject(MessagesService);
  private readonly router = inject(Router);

  protected readonly trimestres = TRIMESTRES;
  protected readonly preparer = PREPARER;
  protected readonly maxDemandes = MAX_DEMANDES;
  protected readonly maxChoix = MAX_CHOIX;
  private readonly jour = aujourdhui();
  /** Vrai après « J'ai reçu une place », quand il faut dire où. */
  protected readonly demandeOu = signal(false);

  protected readonly onglets = computed(() => {
    const noms = titres(this.compte.demandes());
    return enOrdre(this.compte.demandes()).map(([numero]) => ({ numero, nom: noms.get(numero) ?? '' }));
  });
  protected readonly titre = computed(() => this.onglets().find((o) => o.numero === this.compte.ouverte())?.nom ?? '');

  /** La prochaine chose à faire, le bouton qui y mène, et ce que l'étudiant peut noter. */
  protected readonly aFaire = computed<{ phrase: string; bouton: Geste | null; gestes: Geste[] } | null>(() => {
    const d = this.compte.demande();
    if (!d) return null;
    const trimestre = TRIMESTRES.find((t) => t.id === d.trimestre) ?? TRIMESTRES[0];
    const periode = periodeDe(d, this.jour);
    switch (d.etape) {
      case 'preparation':
        return { ...this.aPreparer(d), gestes: d.choix.length > 0 ? [{ libelle: 'Je l’ai déposée', faire: () => this.noter('Demande déposée', { etape: 'deposee', deposeLe: this.jour }) }] : [] };
      case 'deposee':
        return {
          phrase: periode ? `Attends la réponse de Poly, en ${periode.places}.` : 'Attends la réponse de Poly.',
          bouton: null,
          gestes: [
            { libelle: 'J’ai reçu une place', faire: () => (d.choix.length === 1 ? this.recevoir(d.choix[0]) : this.demandeOu.set(true)) },
            { libelle: 'Je n’ai pas eu de place', faire: () => this.noter('Réponse notée', { etape: 'refusee' }) },
          ],
        };
      case 'place':
        return {
          phrase: `Fais approuver ton contrat d’études avant le ${enClair(trimestre.contratAvant)}.`,
          bouton: { libelle: 'Ouvrir mon contrat', faire: () => this.aller(d.prise, '/dossier', { piece: 'contrat' }) },
          gestes: [{ libelle: 'Mon contrat est approuvé', faire: () => this.noter('Contrat approuvé', { etape: 'approuvee' }) }],
        };
      case 'refusee':
        return { phrase: 'Pas de place cette fois. Tu peux préparer une autre demande.', bouton: this.compte.peutEnCreer() ? { libelle: 'Nouvelle demande', faire: () => this.creer() } : null, gestes: [] };
      case 'approuvee':
        return { phrase: `Tout est approuvé. Si tes cours changent, refais ton contrat avant le ${enClair(trimestre.modifierAvant)}.`, bouton: null, gestes: [] };
    }
  });
  /** Où l'étudiant peut avoir reçu une place. */
  protected readonly lieux = computed(() =>
    (this.compte.demande()?.choix ?? []).map((id) => ({ id, nom: this.nom(id) })),
  );

  constructor() {
    this.dossier.demanderUniversites();
    // Personne de connecté, ou un plan à ranger d'abord : c'est la page de connexion qui s'en occupe.
    effect(() => {
      if (!this.compte.ouvert()) untracked(() => this.router.url.startsWith('/demandes') && void this.router.navigate(['/connexion'], { replaceUrl: true }));
    });
  }

  private nom(id: string): string {
    return this.dossier.universites().find((u) => u.id === id)?.nom ?? id;
  }

  private aPreparer(d: DemandeGardee): { phrase: string; bouton: Geste } {
    if (!this.parcours.cleGrille()) return { phrase: 'Dis-nous d’abord quelle grille tu suis.', bouton: { libelle: 'Compléter mon profil', faire: () => this.aller(null, '/profil') } };
    if (d.choix.length === 0) return { phrase: 'Choisis une première université.', bouton: { libelle: 'Choisir une université', faire: () => this.choisir() } };
    const sans = d.choix.find((id) => Object.keys(d.plan.retenus[`${this.parcours.cleGrille()}/${id}`] ?? {}).length === 0);
    if (sans) return { phrase: `Choisis tes cours : ${this.nom(sans)} n’en a pas encore.`, bouton: { libelle: 'Choisir mes cours', faire: () => this.aller(sans, '/correspondance') } };
    const periode = periodeDe(d, this.jour);
    return {
      phrase: periode ? `Réunis tes pièces : le dépôt est ${periode.libelle}, sur MoveON.` : 'Le dépôt pour ce trimestre est terminé. Choisis un autre trimestre, ou vois les prochaines dates sur la page de Poly.',
      bouton: { libelle: 'Ouvrir mon dossier', faire: () => this.aller(d.choix[0], '/dossier') },
    };
  }

  /** Ouvre une étape pour une des universités de la demande. */
  private aller(universite: string | null, chemin: string, queryParams?: Record<string, string>): void {
    if (universite) this.parcours.choisirUniversite(universite);
    void this.router.navigate([chemin], { queryParams });
  }

  private choisir(): void {
    this.compte.attendreUnChoix();
    void this.router.navigate(['/universite']);
  }

  private noter(message: string, champs: Parameters<CompteService['suivre']>[0]): void {
    this.demandeOu.set(false);
    this.messages.dire(message, this.compte.suivre(champs));
  }

  protected recevoir(universite: string): void {
    this.noter(`Place notée : ${this.nom(universite)}`, { etape: 'place', prise: universite });
  }

  /** Une étape notée par erreur se corrige aussi plus tard, pas seulement avec « Annuler ». */
  protected reculer(): void {
    const etape = this.compte.demande()?.etape;
    if (etape === 'approuvee') this.noter('Retour à l’étape du contrat', { etape: 'place' });
    else if (etape === 'deposee') this.noter('Retour à la préparation', { etape: 'preparation', deposeLe: null });
    else this.noter('Retour à l’attente de la réponse', { etape: 'deposee', prise: null });
  }

  protected ouvrir(numero: string): void {
    this.demandeOu.set(false);
    this.compte.ouvrirDemande(numero);
  }

  protected creer(): void {
    this.demandeOu.set(false);
    const annuler = this.compte.creerDemande();
    if (annuler) this.messages.dire(`Nouvelle demande : ${this.titre()}`, annuler);
  }

  protected effacer(): void {
    const nom = this.titre();
    this.demandeOu.set(false);
    this.messages.dire(`Demande supprimée : ${nom}`, this.compte.effacerDemande());
  }
}
