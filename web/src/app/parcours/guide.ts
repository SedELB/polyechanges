import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, signal } from '@angular/core';
import { type CanActivateFn, NavigationStart, Router } from '@angular/router';
import { MessagesService } from '../commun/messages';
import { CompteService } from '../compte/compte';
import { MAX_CHOIX } from '../compte/modele';
import { ETAPES } from '../etapes/etapes';
import { MouvementService } from '../mouvement/mouvement';
import { DossierService } from './dossier';
import { ParcoursService } from './parcours';

export const CLE_ETAPE = 'polyechanges.etape';
export const RANGS = ['1er', '2e', '3e'];
/** Les étapes qui parlent d'une seule université à la fois. */
export const PAR_UNIVERSITE = ['/correspondance', '/bilan', '/dossier'];
/** Une fenêtre, un menu ou une aide que la personne vient d'ouvrir ; pas une infobulle, qui s'ouvre au survol. */
const OUVERT = 'dialog[open], .panneau:popover-open';

const cheminDe = (url: string): string => url.split(/[?#]/)[0];
const estEtape = (url: string): boolean => ETAPES.some((e) => `/${e.chemin}` === cheminDe(url));

/**
 * Mène l'étudiant d'une étape à la suivante, et d'un choix d'université au suivant. Poly accepte trois choix en ordre : ceux de
 * la demande ouverte avec un compte, sinon les universités où un cours est retenu.
 */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly compte = inject(CompteService);
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly mouvement = inject(MouvementService);
  private readonly document = inject(DOCUMENT);
  private readonly stockage = this.document.defaultView?.localStorage ?? null;

  /** Une fois la demande déposée, ses choix sont ceux que Poly a reçus. */
  private readonly modifiable = computed(() => (this.compte.demande()?.etape ?? 'preparation') === 'preparation');
  private readonly gardes = computed(() => this.compte.demande()?.choix ?? this.parcours.universitesRetenues().slice(0, MAX_CHOIX));
  /** Les choix en ordre ; l'université ouverte en est un dès qu'elle est choisie, s'il reste de la place. */
  readonly choix = computed<readonly string[]>(() => {
    const ouverte = this.parcours.universite();
    const gardes = this.gardes();
    return ouverte && !gardes.includes(ouverte) && gardes.length < MAX_CHOIX && this.modifiable() ? [...gardes, ouverte] : gardes;
  });
  /** Vrai s'il reste un choix à faire. */
  readonly place = computed(() => this.modifiable() && this.choix().length < MAX_CHOIX);
  /** « 2e », ou `null` si l'université n'est pas un des choix. */
  readonly rang = (id: string): string | null => RANGS[this.choix().indexOf(id)] ?? null;

  /** Les choix en ordre, puis l'université ouverte si elle n'en est pas un. Vide tant que leurs noms ne sont pas lus. */
  readonly universites = computed(() => {
    const ouverte = this.parcours.universite();
    const choix = this.choix();
    const lues = new Map(this.dossier.universites().map((u) => [u.id, u]));
    return (ouverte && !choix.includes(ouverte) ? [...choix, ouverte] : choix).flatMap((id) => {
      const u = lues.get(id);
      return u ? [{ id, nom: u.nom, pays: u.pays, rang: this.rang(id) }] : [];
    });
  });

  /** Ce qui vient après les cours d'une université : un choix sans cours, un nouveau choix, puis le bilan. */
  readonly apresCours = computed((): { libelle: string; vers: string; params: Record<string, string>; universite?: string } => {
    const finis = new Set(this.parcours.universitesRetenues());
    const sansCours = this.choix().find((id) => id !== this.parcours.universite() && !finis.has(id));
    if (sansCours) return { libelle: `Suivant : cours du ${this.rang(sansCours)} choix`, vers: '/correspondance', params: {}, universite: sansCours };
    const n = this.choix().length;
    return this.place() ? { libelle: `Suivant : ${RANGS[n]} choix`, vers: '/universite', params: { choix: String(n + 1) } } : { libelle: 'Suivant : bilan', vers: '/bilan', params: {} };
  });

  private readonly derniere = signal<string | null>(this.lire());
  /** La dernière étape ouverte, avec ce qui y était ouvert ; `null` à la première visite. */
  readonly reprise = this.derniere.asReadonly();

  /** Retient où l'étudiant en est, pour « Reprendre ». */
  noter(url: string): void {
    if (!estEtape(url) || url === this.derniere()) return;
    this.derniere.set(url);
    try {
      this.stockage?.setItem(CLE_ETAPE, url);
    } catch {
      // Stockage indisponible : « Reprendre » mènera à la première étape à faire.
    }
  }

  /** Fait d'une université le prochain choix ; redonne de quoi annuler. */
  choisir(id: string): () => void {
    const avant = this.parcours.photo();
    const demande = this.compte.demande();
    const annuler = demande && this.place() && !demande.choix.includes(id) ? this.compte.suivre({ choix: [...demande.choix, id] }) : null;
    this.parcours.choisirUniversite(id);
    return () => {
      annuler?.();
      this.parcours.restaurer(avant);
    };
  }

  /** Enlève une université des choix ; redonne de quoi annuler. Avec un compte, ses cours restent parmi les essais. */
  retirer(id: string): () => void {
    const avant = this.parcours.photo();
    const demande = this.compte.demande();
    const annuler = demande ? this.compte.suivre({ choix: demande.choix.filter((c) => c !== id) }) : null;
    if (!demande) this.parcours.oublierUniversite(id);
    if (this.parcours.universite() === id) this.parcours.choisirUniversite(this.gardes()[0] ?? null);
    return () => {
      annuler?.();
      this.parcours.restaurer(avant);
    };
  }

  /**
   * Laisse voir un choix avant d'ouvrir la suite, puis dit ce que la personne a fait pendant ce temps :
   * - `avance` : rien, la suite peut s'ouvrir ;
   * - `reste` : elle est partie ailleurs ou a ouvert une fenêtre ; son choix est gardé, mais on ne la déplace plus ;
   * - `change` : ses choix ne sont plus les mêmes ; il n'y a plus rien à annoncer ni à annuler.
   */
  async laisserVoir(ms: number): Promise<'avance' | 'reste' | 'change'> {
    const etat = (): string => JSON.stringify([this.parcours.photo(), this.choix()]);
    const avant = etat();
    let partie = false;
    const suivi = this.routeur.events.subscribe((e) => (partie ||= e instanceof NavigationStart));
    await this.mouvement.laisserVoir(ms);
    suivi.unsubscribe();
    if (etat() !== avant) return 'change';
    return partie || this.document.querySelector(OUVERT) ? 'reste' : 'avance';
  }

  /** Les cours de cette université sont choisis : on passe à la suite. */
  async continuer(): Promise<void> {
    const { vers, params, universite } = this.apresCours();
    if (universite) this.parcours.choisirUniversite(universite);
    await this.routeur.navigate([vers], { queryParams: params });
  }

  /** Où mène un choix, vu de la page ouverte : la même étape si elle parle d'une université, sinon sa fiche. */
  versChoix(id: string, url: string): { vers: string; params: Record<string, string> } {
    const chemin = cheminDe(url);
    return PAR_UNIVERSITE.includes(chemin) ? { vers: chemin, params: {} } : { vers: '/universite', params: { fiche: id } };
  }

  /** Tout est déjà gardé à chaque geste : quitter ne fait que le dire, et ramène au départ. */
  async quitter(): Promise<void> {
    const ouvert = this.compte.ouvert();
    await this.routeur.navigate([ouvert ? '/demandes' : '/']);
    this.messages.dire(ouvert ? 'Enregistré : tu peux fermer la page' : 'Enregistré dans ce navigateur : tu peux fermer la page');
  }

  private lire(): string | null {
    try {
      const url = this.stockage?.getItem(CLE_ETAPE) ?? null;
      return url && estEtape(url) ? url : null;
    } catch {
      return null;
    }
  }
}

/** Entre deux choix, aucune université n'est ouverte : ces étapes s'ouvrent alors sur le premier. */
export const ouvrirUnChoix: CanActivateFn = () => {
  const parcours = inject(ParcoursService);
  const [premier] = inject(GuideService).choix();
  if (!parcours.universite() && premier) parcours.choisirUniversite(premier);
  return true;
};
