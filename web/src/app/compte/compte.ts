import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, effect, Injectable, inject, signal, untracked } from '@angular/core';
import { FichiersService } from '../demande/fichiers';
import { cleDe, ParcoursService } from '../parcours/parcours';
import { type BaseComptes, OUVRIR_BASE, type Utilisateur } from './base';
import {
  ajouterChoix, composer, type CompteGarde, compteVersBase, demandeDe, type DemandeGardee, demandeVersBase, empreinteDe, enOrdre, essayees, lireCompte, lireDemandeGardee, nouvelleDemande, numeroLibre,
  parcoursVide, separer,
} from './modele';

/** Le compte tel que ce navigateur le connaît : il s'ouvre sans attendre la base, et garde ce qui n'est pas encore parti. */
interface Copie {
  id: string;
  courriel: string;
  compte: CompteGarde;
  demandes: Record<string, DemandeGardee>;
  /** La demande dont parlent les six étapes. */
  ouverte: string;
  /** Ce qui reste à envoyer : `compte`, ou le numéro d'une demande (effacée si elle n'est plus là). */
  aEnvoyer: string[];
}

export const CLE_COMPTE = 'polyechanges.compte';
const COMPTE = 'compte';
/** Un envoi suit le dernier changement de peu : cocher cinq cours n'écrit qu'une fois. */
export const DELAI_ENVOI = 1500;
const DELAI_REPRISE = 30_000;

/**
 * Le compte et ses demandes. Sans compte, ce service ne fait rien : le parcours reste dans le navigateur. Avec un compte, la
 * demande ouverte est le parcours lui-même, et chaque changement part vers la base peu après.
 */
@Injectable({ providedIn: 'root' })
export class CompteService {
  private readonly ouvrirBase = inject(OUVRIR_BASE);
  private readonly parcours = inject(ParcoursService);
  private readonly fichiers = inject(FichiersService);
  private readonly fenetre = inject(DOCUMENT).defaultView;

  /** Faux si le site n'a pas de projet Firebase : rien ne parle alors de comptes. */
  readonly possible = this.ouvrirBase !== null;
  private readonly copie = signal<Copie | null>(this.lireCopie());
  private readonly utilisateurEtat = signal<Utilisateur | null>(null);
  /** Ce que la base a dit, en attendant que l'étudiant décide quoi faire du plan de ce navigateur. */
  private readonly enAttente = signal<Omit<Copie, 'ouverte' | 'aEnvoyer'> | null>(null);
  private readonly panneEtat = signal(false);
  private readonly chargementEtat = signal(false);

  readonly utilisateur = this.utilisateurEtat.asReadonly();
  /** Vrai quand les demandes sont là. */
  readonly ouvert = computed(() => this.copie() !== null);
  readonly chargement = this.chargementEtat.asReadonly();
  /** Vrai si la base n'a pas pu être lue et que ce navigateur n'a pas de copie. */
  readonly illisible = computed(() => this.panneEtat() && !this.ouvert());
  readonly aConfirmer = computed(() => this.utilisateurEtat()?.confirme === false);
  /** Vrai s'il faut demander quoi faire du plan de ce navigateur. */
  readonly planARanger = computed(() => this.enAttente() !== null);
  /** Vrai si le compte a encore de la place pour ce plan. */
  readonly peutGarderLePlan = computed(() => numeroLibre(this.enAttente()?.demandes ?? {}) !== null);
  readonly courriel = computed(() => this.copie()?.courriel ?? this.utilisateurEtat()?.courriel ?? '');
  readonly demandes = computed(() => this.copie()?.demandes ?? {});
  readonly ouverte = computed(() => this.copie()?.ouverte ?? null);
  readonly demande = computed(() => {
    const c = this.copie();
    return c ? c.demandes[c.ouverte] : null;
  });
  readonly compte = computed(() => this.copie()?.compte ?? null);
  readonly peutEnCreer = computed(() => numeroLibre(this.demandes()) !== null);
  /** Où en est l'enregistrement. */
  readonly enregistrement = computed<'fait' | 'en-cours' | 'plus-tard'>(() => {
    if ((this.copie()?.aEnvoyer.length ?? 0) === 0) return 'fait';
    return this.panneEtat() ? 'plus-tard' : 'en-cours';
  });

  private base: Promise<BaseComptes> | null = null;
  private minuterie: ReturnType<typeof setTimeout> | undefined;
  private envoi: Promise<void> | null = null;
  /** Vrai après « Ajouter un choix » : la prochaine université choisie entre dans la demande. */
  private attendUnChoix = false;
  private derniereLecture = 0;

  constructor() {
    if (!this.possible) return;
    effect(() => {
      const etat = this.parcours.photo();
      untracked(() => this.noter(etat));
    });
    // Quelqu'un est connecté ici : on rouvre la base pour rattraper les autres appareils.
    if (this.copie()) void this.ouvrir().catch(() => this.panneEtat.set(true));
    const fin = new AbortController();
    this.fenetre?.addEventListener('online', () => void this.rattraper(), { signal: fin.signal });
    this.fenetre?.addEventListener(
      'storage',
      (e) => {
        if (e.key === CLE_COMPTE) this.suivreOnglet();
      },
      { signal: fin.signal },
    );
    this.fenetre?.document.addEventListener(
      'visibilitychange',
      () => {
        if (this.fenetre?.document.visibilityState === 'visible') void this.rattraper();
        else void this.envoyer();
      },
      { signal: fin.signal },
    );
    // Le site dure autant que la page ; un test, non : son envoi prévu n'écrit pas dans le suivant.
    inject(DestroyRef).onDestroy(() => {
      fin.abort();
      clearTimeout(this.minuterie);
    });
  }

  /** Télécharge Firebase et retrouve qui est connecté. */
  ouvrir(): Promise<BaseComptes> {
    if (!this.ouvrirBase) return Promise.reject(new Error('comptes fermés'));
    this.base ??= this.ouvrirBase().then(
      (base) => {
        base.suivre((u) => void this.arriver(u));
        return base;
      },
      (e: unknown) => {
        this.base = null;
        throw e;
      },
    );
    return this.base;
  }

  /** Le lien de confirmation a été ouvert dans un autre onglet : `true` si le compte est maintenant confirmé. */
  async verifierConfirmation(): Promise<boolean> {
    const u = await (await this.ouvrir()).relire();
    if (u?.confirme) await this.arriver(u);
    return u?.confirme === true;
  }

  /** Quitte un compte qui n'a encore rien reçu : le plan reste dans ce navigateur. */
  async changerDeCompte(): Promise<void> {
    await (await this.ouvrir()).deconnecter();
  }

  /** Relit le compte après une panne. */
  async reessayer(): Promise<void> {
    const u = this.utilisateurEtat();
    if (u?.confirme) await this.charger(u);
    else await this.ouvrir();
  }

  /* Les demandes ---------------------------------------------------------------------------------------------- */

  /** Réponse à `planARanger` : garde le plan de ce navigateur comme nouvelle demande, ou le laisse tomber. */
  rangerPlan(garder: boolean): void {
    const attente = this.enAttente();
    if (!attente) return;
    this.enAttente.set(null);
    const numero = garder ? numeroLibre(attente.demandes) : null;
    if (numero === null) return this.montrer({ ...attente, ouverte: derniere(attente.demandes), aEnvoyer: [] });
    const etat = this.parcours.photo();
    const compte = completer(attente.compte, separer(etat).compte);
    const demande = demandeDe(etat, Date.now());
    this.fichiers.suivreDemande(demande.choix, numero);
    this.montrer({ ...attente, compte, demandes: { ...attente.demandes, [numero]: demande }, ouverte: numero, aEnvoyer: [COMPTE, numero] });
    this.programmer();
  }

  ouvrirDemande(numero: string): void {
    const c = this.copie();
    if (c && c.ouverte !== numero && c.demandes[numero]) this.montrer({ ...c, ouverte: numero });
  }

  /** Crée une demande et l'ouvre ; redonne de quoi annuler. */
  creerDemande(): (() => void) | null {
    const c = this.copie();
    const numero = c && numeroLibre(c.demandes);
    if (!c || !numero) return null;
    const avant = c.ouverte;
    this.montrer({ ...c, demandes: { ...c.demandes, [numero]: nouvelleDemande(Object.values(c.demandes), Date.now()) }, ouverte: numero, aEnvoyer: ajoutes(c.aEnvoyer, numero) });
    this.programmer();
    return () => this.retirer(numero, avant);
  }

  /** Efface la demande ouverte ; s'il n'en reste aucune, une nouvelle prend sa place. Redonne de quoi annuler. */
  effacerDemande(): () => void {
    const c = this.copie();
    if (!c) return () => undefined;
    const numero = c.ouverte;
    const effacee = c.demandes[numero];
    this.retirer(numero, numero);
    return () => {
      const apres = this.copie();
      if (!apres) return;
      this.montrer({ ...apres, demandes: { ...apres.demandes, [numero]: { ...effacee, modifieLe: Date.now() } }, ouverte: numero, aEnvoyer: ajoutes(apres.aEnvoyer, numero) });
      this.programmer();
    };
  }

  /** Change le suivi de la demande ouverte ; redonne de quoi annuler. */
  suivre(champs: Partial<Pick<DemandeGardee, 'choix' | 'etape' | 'prise' | 'deposeLe'>>): () => void {
    const c = this.copie();
    if (!c) return () => undefined;
    const numero = c.ouverte;
    const { choix, etape, prise, deposeLe } = c.demandes[numero];
    this.changer(numero, champs);
    return () => this.changer(numero, { choix, etape, prise, deposeLe });
  }

  /** La prochaine université choisie entrera dans les choix de la demande. */
  attendreUnChoix(): void {
    this.attendUnChoix = true;
    // Une université ouverte sans être dans les choix doit pouvoir être choisie à nouveau.
    const ouverte = this.parcours.universite();
    if (ouverte && !this.demande()?.choix.includes(ouverte)) this.parcours.choisirUniversite(null);
  }

  /* Partir ---------------------------------------------------------------------------------------------------- */

  /** Envoie ce qui reste, puis retire le plan de ce navigateur. `false` si l'envoi n'a pas marché : rien n'est retiré. */
  async deconnecter(effacerFichiers: boolean, malgreTout = false): Promise<boolean> {
    await this.envoyer();
    if (this.enregistrement() !== 'fait' && !malgreTout) return false;
    const base = await this.ouvrir().catch(() => null);
    this.vider(effacerFichiers);
    await base?.deconnecter();
    return true;
  }

  /** Efface les demandes, le compte, puis tout ce que ce navigateur en gardait. */
  async supprimer(motDePasse: string | null): Promise<void> {
    const base = await this.ouvrir();
    const u = this.utilisateurEtat();
    if (!u) throw new Error('personne n’est connecté');
    await base.reconfirmer(motDePasse);
    clearTimeout(this.minuterie);
    await this.envoi;
    // Relues dans la base : un autre appareil a pu en ajouter.
    const { demandes } = await base.lire(u.id);
    await Promise.all(Object.keys(demandes).map((n) => base.ecrireDemande(u.id, n, null)));
    await base.ecrireCompte(u.id, null);
    this.vider(true);
    await base.effacerCompte();
  }

  /* Dedans ---------------------------------------------------------------------------------------------------- */

  private async arriver(u: Utilisateur | null): Promise<void> {
    this.utilisateurEtat.set(u);
    if (!u) {
      this.enAttente.set(null);
      // Déconnexion dans un autre onglet : il a vidé ce navigateur, celui-ci oublie le plan aussi.
      if (this.copie() && !this.lireCopie()) this.vider(false);
      // Session finie par la base (compte fermé…) : le plan reste ici, mais il ne suit plus le compte.
      else this.garder(null);
      return;
    }
    if (u.confirme) await this.charger(u);
  }

  /** Un autre onglet a changé la copie : celui-ci montre la même chose. */
  private suivreOnglet(): void {
    const autre = this.lireCopie();
    if (autre) this.montrer(autre);
    else if (this.copie()) this.vider(false);
  }

  private async charger(u: Utilisateur): Promise<void> {
    if (this.chargementEtat()) return;
    this.chargementEtat.set(true);
    try {
      const lu = await (await this.ouvrir()).lire(u.id);
      if (this.utilisateurEtat()?.id !== u.id) return;
      this.derniereLecture = Date.now();
      this.panneEtat.set(false);
      const demandes = Object.fromEntries(
        Object.entries(lu.demandes).flatMap(([n, d]) => {
          const demande = lireDemandeGardee(d);
          return demande ? [[n, demande]] : [];
        }),
      );
      this.accueillir(u, lireCompte(lu.compte), demandes);
    } catch {
      this.panneEtat.set(true);
      this.reprendrePlusTard();
    } finally {
      this.chargementEtat.set(false);
      const actuel = this.utilisateurEtat();
      if (actuel?.confirme && actuel.id !== u.id) void this.charger(actuel);
    }
  }

  private accueillir(u: Utilisateur, compte: CompteGarde | null, demandes: Record<string, DemandeGardee>): void {
    // Le plan de quelqu'un d'autre n'entre pas dans ce compte.
    if (this.copie() && this.copie()?.id !== u.id) this.vider(false);
    const etat = this.parcours.photo();
    // Un changement fait pendant la lecture compte aussi.
    this.noter(etat);
    const ici = this.copie();
    if (ici) return this.fusionner(ici, u, compte, demandes);
    const maintenant = Date.now();
    const base = { id: u.id, courriel: u.courriel, compte: compte ?? { ...separer(etat).compte, modifieLe: maintenant }, demandes };
    if (Object.keys(demandes).length === 0) {
      // Première connexion : le plan de ce navigateur, même vide, devient la première demande.
      this.montrer({ ...base, compte: { ...separer(etat).compte, modifieLe: maintenant }, demandes: { 1: demandeDe(etat, maintenant) }, ouverte: '1', aEnvoyer: [COMPTE, '1'] });
      this.programmer();
    } else if (parcoursVide(etat)) this.montrer({ ...base, ouverte: derniere(demandes), aEnvoyer: [] });
    else this.enAttente.set(base);
  }

  /** Ce navigateur et la base ont peut-être changé chacun de leur côté : le dernier changement gagne, document par document. */
  private fusionner(ici: Copie, u: Utilisateur, compte: CompteGarde | null, distantes: Record<string, DemandeGardee>): void {
    const aEnvoyer = ici.aEnvoyer.filter((cle) => {
      const distant = cle === COMPTE ? compte : distantes[cle];
      const local = cle === COMPTE ? ici.compte : ici.demandes[cle];
      return !distant || !local || local.modifieLe > distant.modifieLe;
    });
    const demandes = Object.fromEntries(
      [...new Set([...Object.keys(distantes), ...Object.keys(ici.demandes)])].flatMap((n) => {
        const demande = aEnvoyer.includes(n) ? ici.demandes[n] : distantes[n];
        return demande ? [[n, demande] as const] : [];
      }),
    );
    if (Object.keys(demandes).length === 0) {
      demandes['1'] = nouvelleDemande([], Date.now());
      aEnvoyer.push('1');
    }
    const suite: Copie = {
      id: u.id,
      courriel: u.courriel,
      compte: compte && !aEnvoyer.includes(COMPTE) ? compte : ici.compte,
      demandes,
      ouverte: demandes[ici.ouverte] ? ici.ouverte : derniere(demandes),
      aEnvoyer,
    };
    this.montrer(suite);
    if (aEnvoyer.length > 0) this.programmer();
  }

  /** Le parcours a changé : ce qui diffère de la demande ouverte est noté, puis envoyé. */
  private noter(etat: ReturnType<ParcoursService['photo']>): void {
    const c = this.copie();
    if (!c) return;
    const avant = c.demandes[c.ouverte];
    const { compte, plan, trimestre } = separer(etat);
    const { modifieLe: _c, ...compteAvant } = c.compte;
    const compteChange = empreinteDe(compte) !== empreinteDe(compteAvant);
    const dejaEssayees = essayees(c.compte.profil, avant.plan);
    const nouvelles = essayees(compte.profil, plan).filter((u) => !dejaEssayees.includes(u));
    if (this.attendUnChoix && plan.universite && plan.universite !== avant.plan.universite) {
      nouvelles.push(plan.universite);
      this.attendUnChoix = false;
    }
    // Une fois la demande déposée, ses choix sont ceux que Poly a reçus.
    const choix = avant.etape === 'preparation' ? ajouterChoix(avant.choix, nouvelles) : avant.choix;
    const demandeChange = empreinteDe([plan, trimestre, choix]) !== empreinteDe([avant.plan, avant.trimestre, avant.choix]);
    if (!compteChange && !demandeChange) return;
    const maintenant = Date.now();
    this.garder({
      ...c,
      compte: compteChange ? { ...compte, modifieLe: maintenant } : c.compte,
      demandes: demandeChange ? { ...c.demandes, [c.ouverte]: { ...avant, plan, trimestre, choix, modifieLe: maintenant } } : c.demandes,
      aEnvoyer: ajoutes(c.aEnvoyer, ...(compteChange ? [COMPTE] : []), ...(demandeChange ? [c.ouverte] : [])),
    });
    this.programmer();
  }

  private changer(numero: string, champs: Partial<DemandeGardee>): void {
    const c = this.copie();
    const demande = c?.demandes[numero];
    if (!c || !demande) return;
    this.garder({ ...c, demandes: { ...c.demandes, [numero]: { ...demande, ...champs, modifieLe: Date.now() } }, aEnvoyer: ajoutes(c.aEnvoyer, numero) });
    this.programmer();
  }

  private retirer(numero: string, ouvrir: string): void {
    const c = this.copie();
    if (!c?.demandes[numero]) return;
    const { [numero]: _retiree, ...reste } = c.demandes;
    const demandes = Object.keys(reste).length > 0 ? reste : { [numero]: nouvelleDemande([], Date.now()) };
    this.montrer({ ...c, demandes, ouverte: demandes[ouvrir] ? ouvrir : derniere(demandes), aEnvoyer: ajoutes(c.aEnvoyer, numero) });
    this.programmer();
  }

  /** Garde la copie et met la demande ouverte dans le parcours. */
  private montrer(c: Copie): void {
    this.attendUnChoix = false;
    this.garder(c);
    const etat = composer(c.compte, c.demandes[c.ouverte]);
    if (empreinteDe(separer(etat)) !== empreinteDe(separer(this.parcours.photo()))) this.parcours.restaurer(etat);
  }

  private programmer(delai = DELAI_ENVOI): void {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => void this.envoyer(), delai);
  }

  private reprendrePlusTard(): void {
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => void this.rattraper(true), DELAI_REPRISE);
  }

  /** Relit la base si elle a pu changer ailleurs, ou envoie ce qui attend. */
  private async rattraper(toutDeSuite = false): Promise<void> {
    const u = this.utilisateurEtat();
    if (!u) {
      if (this.copie()) await this.ouvrir().catch(() => this.panneEtat.set(true));
      return;
    }
    if (u.confirme && !this.enAttente() && (toutDeSuite || this.panneEtat() || Date.now() - this.derniereLecture > DELAI_REPRISE)) await this.charger(u);
  }

  /** Envoie ce qui attend ; un seul envoi à la fois, et un changement fait pendant l'envoi repart après. */
  private envoyer(): Promise<void> {
    clearTimeout(this.minuterie);
    return (this.envoi ??= this.vraimentEnvoyer().finally(() => (this.envoi = null)));
  }

  private async vraimentEnvoyer(): Promise<void> {
    try {
      for (;;) {
        const c = this.copie();
        const cle = c?.aEnvoyer[0];
        if (!c || cle === undefined) break;
        const base = await this.ouvrir();
        if (!this.utilisateurEtat()?.confirme) return;
        const document = cle === COMPTE ? c.compte : (c.demandes[cle] ?? null);
        if (cle === COMPTE) await base.ecrireCompte(c.id, compteVersBase(c.compte));
        else await base.ecrireDemande(c.id, cle, document && demandeVersBase(document as DemandeGardee));
        const apres = this.copie();
        if (apres?.id !== c.id) return;
        const memes = (cle === COMPTE ? apres.compte : (apres.demandes[cle] ?? null)) === document;
        this.garder({ ...apres, aEnvoyer: memes ? apres.aEnvoyer.filter((x) => x !== cle) : apres.aEnvoyer });
      }
      this.panneEtat.set(false);
    } catch {
      this.panneEtat.set(true);
      this.reprendrePlusTard();
    }
  }

  private vider(effacerFichiers: boolean): void {
    clearTimeout(this.minuterie);
    this.garder(null);
    this.enAttente.set(null);
    this.parcours.recommencer();
    if (effacerFichiers) this.fichiers.remplacer({});
  }

  private garder(c: Copie | null): void {
    this.copie.set(c);
    try {
      if (c) this.fenetre?.localStorage.setItem(CLE_COMPTE, JSON.stringify(c));
      else this.fenetre?.localStorage.removeItem(CLE_COMPTE);
    } catch {
      // Stockage indisponible : la copie dure le temps de la visite.
    }
  }

  private lireCopie(): Copie | null {
    try {
      const c = JSON.parse(this.fenetre?.localStorage.getItem(CLE_COMPTE) ?? 'null') as Copie | null;
      return this.possible && c?.id && c.compte && c.demandes?.[c.ouverte] && Array.isArray(c.aEnvoyer) ? c : null;
    } catch {
      return null;
    }
  }
}

const ajoutes = (liste: readonly string[], ...cles: string[]): string[] => [...new Set([...liste, ...cles])];
/** Le compte gagne ; le plan de ce navigateur remplit seulement ce qui y manque. */
function completer(compte: CompteGarde, ici: Omit<CompteGarde, 'modifieLe'>): CompteGarde {
  const coordonnees = { ...compte.coordonnees };
  for (const [cle, valeur] of Object.entries(ici.coordonnees) as [keyof typeof coordonnees, string][]) coordonnees[cle] ||= valeur;
  return { profil: cleDe(compte.profil) ? compte.profil : ici.profil, coordonnees, faits: { ...ici.faits, ...compte.faits }, modifieLe: Date.now() };
}
/** La demande changée le plus récemment. */
const derniere = (demandes: Record<string, DemandeGardee>): string => enOrdre(demandes).reduce((a, b) => (b[1].modifieLe > a[1].modifieLe ? b : a))[0];
