import { DOCUMENT } from '@angular/common';
import { computed, effect, Injectable, inject, linkedSignal, type Signal, signal, untracked } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { CHARGE_ECHANGE } from '@shared/mvp';
import { MessagesService } from '../commun/messages';
import { CompteService } from '../compte/compte';
import { MAX_CHOIX } from '../compte/modele';
import type { DossiersService } from '../demande/dossiers';
import { ETAPES } from '../etapes/etapes';
import { AVANCE } from '../voyage/plan';
import { DossierService } from './dossier';
import { ParcoursService } from './parcours';

export const CLE_ETAPE = 'polyechanges.etape';
export const RANGS = ['1er', '2e', '3e'];
/** Les étapes qui parlent d'une seule université à la fois. */
export const PAR_UNIVERSITE = ['/correspondance', '/dossier'];

const cheminDe = (url: string): string => url.split(/[?#]/)[0];
const numero = (url: string): number => ETAPES.findIndex((e) => `/${e.chemin}` === cheminDe(url));
const estEtape = (url: string): boolean => numero(url) >= 0;

/** Un bouton « Suivant » : ce qu'il dit, et où il mène. */
interface Suite {
  libelle: string;
  vers: string;
  params: Record<string, string>;
  /** L'université à ouvrir avant d'y aller. */
  universite?: string;
}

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
  private readonly document = inject(DOCUMENT);
  private readonly stockage = this.document.defaultView?.localStorage ?? null;

  /** Une fois la demande déposée, ses choix sont ceux que Poly a reçus. */
  readonly modifiable = computed(() => (this.compte.demande()?.etape ?? 'preparation') === 'preparation');
  private readonly gardes = computed(() => this.compte.demande()?.choix ?? this.parcours.universitesChoisies().slice(0, MAX_CHOIX));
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

  /** Les crédits qui manquent à un choix pour partir ; 0 tant que la grille n'est pas lue, ou une fois la demande déposée. */
  readonly manqueDe = (id: string, credits = this.dossier.creditsDe(id)): number =>
    this.dossier.grille() && this.modifiable() ? Math.max(0, CHARGE_ECHANGE.min - credits) : 0;

  /** Les dossiers de chaque choix, une fois qu'un écran les a lus : leur code ne se charge pas à la première visite. */
  readonly dossiers = signal<DossiersService | null>(null);
  /** Tout est prêt, et rien n'est encore déposé. */
  readonly fini = computed(() => this.dossiers()?.fini() ?? false);
  /** Vrai dès que l'étudiant a choisi un programme ou fait une étape : avant, seul « Commencer » ouvre le parcours. */
  readonly entame = computed(() => this.parcours.profil().programme !== null || this.dossier.faites().size > 0);
  /** Les étapes faites ; toutes, quand tous les dossiers sont prêts. Une étape qui s'est refermée ne compte plus : ses choix restent gardés. */
  readonly faites = this.enAttendantLaGrille<ReadonlySet<string>>(
    () => new Set(this.fini() ? ETAPES.map((e) => e.chemin) : [...this.dossier.faites()].filter((chemin) => !this.fermees().has(chemin))),
    (avant) => new Set([...avant, 'profil']),
  );

  /**
   * Les étapes pas encore ouvertes, et ce qu'elles attendent : chacune s'ouvre quand celle d'avant est finie. Tant que la grille n'est
   * pas lue, rien ne change (à la première visite, rien n'est fermé) ; une demande déposée se relit en entier.
   */
  readonly fermees = this.enAttendantLaGrille<ReadonlyMap<string, string>>(() => this.attentes(), (avant) => new Map([...avant].filter(([chemin]) => chemin !== 'grille')));

  private attentes(): ReadonlyMap<string, string> {
    const grille = this.parcours.cleGrille() !== null;
    if (grille && (!this.dossier.grille() || !this.modifiable() || this.fini())) return new Map();
    const faites = this.dossier.faites();
    const cours = `après ${CHARGE_ECHANGE.min} crédits de cours retenus`;
    const attentes: [string, boolean, string][] = [
      ['grille', grille, 'après ton programme, ton année et ta concentration'],
      ['universite', faites.has('grille'), `après ${CHARGE_ECHANGE.min} crédits à faire en échange`],
      ['correspondance', faites.has('universite'), 'après le choix d’une université'],
      ['bilan', faites.has('correspondance'), cours],
      ['dossier', faites.has('correspondance'), cours],
    ];
    const premiere = attentes.findIndex(([, prete]) => !prete);
    return new Map(premiere < 0 ? [] : attentes.slice(premiere).map(([chemin, , raison]) => [chemin, raison]));
  }

  /**
   * Un état des étapes qui ne clignote pas : pendant qu'une autre grille se lit, celui d'avant reste. Sans cela, les cadenas s'ouvrent
   * et se referment à chaque concentration choisie.
   */
  private enAttendantLaGrille<T>(lire: () => T, garder: (avant: T) => T): Signal<T> {
    return linkedSignal<{ attend: boolean; valeur: T }, T>({
      source: () => ({ attend: this.parcours.cleGrille() !== null && !this.dossier.grille(), valeur: lire() }),
      computation: ({ attend, valeur }, avant) => (attend && avant ? garder(avant.value) : valeur),
    });
  }

  /** La première étape à finir ; toujours ouverte. */
  readonly aFinir = computed(() => ETAPES.find((e) => !this.faites().has(e.chemin)) ?? ETAPES[0]);

  /** Des cours choisis dans « Équivalences », que la grille cochera dès qu'elle s'ouvre. */
  readonly prevus = signal<readonly string[]>([]);

  /** L'université dont le choix attend une réponse : la question se pose sur sa fiche. */
  readonly aConfirmer = signal<string | null>(null);

  /** L'étape la plus avancée que l'étudiant a quittée pour revenir corriger quelque chose. */
  private readonly quittee = signal<string | null>(null);
  /** Le bilan ou le dossier, quand on en revient : une fois la correction faite, on y retourne sans refaire le chemin. */
  readonly retour = computed((): Suite | null => {
    const url = this.quittee();
    const vers = cheminDe(url ?? '');
    if (!url || vers === '/correspondance' || this.parcours.universitesRetenues().length === 0) return null;
    return { libelle: vers === '/dossier' ? 'Revenir au dossier' : 'Revenir au bilan', vers, params: Object.fromEntries(new URLSearchParams(url.split('?')[1])) };
  });

  /** Ce qui vient après la grille : l'université, ou les cours de celle qu'on corrige. */
  readonly apresGrille = computed((): Suite => {
    const ici = this.parcours.universite();
    if (!ici || !this.quittee()) return { libelle: 'Suivant : université', vers: '/universite', params: {} };
    const sans = this.dossier.enEchange().find((c) => !this.parcours.retenus()[c.sigle]);
    const retour = this.retour();
    if (retour && !sans && this.manqueDe(ici) === 0) return retour;
    const rang = this.rang(ici);
    return { libelle: rang ? `Suivant : cours du ${rang} choix` : 'Suivant : cours', vers: '/correspondance', params: sans ? { cours: sans.sigle } : {} };
  });

  /** Ce qui vient après les cours d'une université : l'étape qu'on a quittée, un choix à compléter, un nouveau choix, ou le bilan. */
  readonly apresCours = computed((): Suite => {
    const retour = this.retour();
    if (retour) return retour;
    const aCompleter = this.choix().find((id) => id !== this.parcours.universite() && this.manqueDe(id) > 0);
    if (aCompleter) return { libelle: `Suivant : cours du ${this.rang(aCompleter)} choix`, vers: '/correspondance', params: {}, universite: aCompleter };
    const n = this.choix().length;
    return this.place() ? { libelle: `Suivant : ${RANGS[n]} choix`, vers: '/universite', params: { choix: String(n + 1) } } : { libelle: 'Suivant : bilan', vers: '/bilan', params: {} };
  });

  private readonly derniere = signal<string | null>(this.lire());
  /** La dernière étape ouverte, avec ce qui y était ouvert ; `null` à la première visite, ou si elle s'est refermée. */
  readonly reprise = computed(() => {
    const url = this.derniere();
    return url && !this.fermees().has(cheminDe(url).slice(1)) ? url : null;
  });

  constructor() {
    let avant = this.compte.ouverte();
    effect(() => {
      const ouverte = this.compte.ouverte();
      if (avant && ouverte && avant !== ouverte) untracked(() => this.repartir());
      avant = ouverte;
    });
  }

  /** Retient où l'étudiant en est, pour « Reprendre ». */
  noter(url: string): void {
    const avant = this.derniere();
    if (!estEtape(url) || url === avant) return;
    this.derniere.set(url);
    const loin = numero(this.quittee() ?? '');
    if (numero(url) >= loin) this.quittee.set(null);
    const recule = avant !== null && numero(avant) > numero(url) && numero(avant) >= numero('/correspondance');
    if (recule && numero(avant) > loin) this.quittee.set(avant);
    try {
      this.stockage?.setItem(CLE_ETAPE, url);
    } catch {
      // Stockage indisponible : « Reprendre » mènera à la première étape à faire.
    }
  }

  /** Une autre demande commence ou s'ouvre : l'endroit où l'on était dans celle d'avant ne compte plus. */
  repartir(): void {
    this.quittee.set(null);
    this.derniere.set(null);
    this.prevus.set([]);
    try {
      this.stockage?.removeItem(CLE_ETAPE);
    } catch {
      // Stockage indisponible : rien n'y était gardé.
    }
  }

  /**
   * Vrai si cette université ne devient pas un choix d'un clic : elle n'a pas de cours, ou Poly n'y nomme pas le programme de
   * l'étudiant. Sa fiche s'ouvre alors, et dit pourquoi ou pose la question. Un choix déjà fait se rouvre toujours.
   */
  arreter(id: string): boolean {
    if (this.rang(id)) return false;
    const ferme = this.dossier.sansCours(id);
    if (!ferme && !(this.place() && this.dossier.programmeAbsent(id))) return false;
    if (!ferme) this.aConfirmer.set(id);
    void this.routeur.navigate(['/universite'], { queryParams: { fiche: id } });
    return true;
  }

  /** Fait d'une université le prochain choix ; redonne de quoi annuler. */
  choisir(id: string): () => void {
    const avant = this.parcours.photo();
    const demande = this.compte.demande();
    const annuler = demande && this.place() && !demande.choix.includes(id) ? this.compte.suivre({ choix: [...demande.choix, id] }) : null;
    // Sans compte, le navigateur garde chaque choix : en faire un deuxième ne remplace plus le premier.
    if (!demande && (this.place() || this.choix().includes(id))) {
      const ouverte = this.parcours.universite();
      if (ouverte && this.choix().includes(ouverte)) this.parcours.garderUniversite(ouverte);
      this.parcours.garderUniversite(id);
    }
    this.parcours.choisirUniversite(id);
    return () => {
      annuler?.();
      this.parcours.restaurer(avant);
    };
  }

  /** Écrit les choix dans un autre ordre, ou avec une autre université ; redonne de quoi annuler. */
  private ranger(choix: string[]): () => void {
    const avant = this.parcours.photo();
    const annuler = this.compte.demande() ? this.compte.suivre({ choix }) : null;
    if (!annuler) this.parcours.ordonnerUniversites(choix);
    return () => {
      annuler?.();
      this.parcours.restaurer(avant);
    };
  }

  /** Fait passer un choix devant celui qui le précède. */
  avancer(id: string): () => void {
    const choix = [...this.choix()];
    const i = choix.indexOf(id);
    if (i > 0) [choix[i - 1], choix[i]] = [choix[i], choix[i - 1]];
    return this.ranger(choix);
  }

  /** Trois choix sont faits : une autre université prend la place de l'un d'eux. */
  remplacer(ancienne: string, id: string): () => void {
    const avant = this.parcours.photo();
    const choix = this.choix().map((c) => (c === ancienne ? id : c));
    const annuler = this.ranger(choix);
    if (!this.compte.demande()) this.parcours.oublierUniversite(ancienne);
    this.parcours.choisirUniversite(id);
    return () => {
      annuler();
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

  /** Les cours de cette université sont choisis : on passe à la suite. */
  async continuer(): Promise<void> {
    const { vers, params, universite } = this.apresCours();
    if (universite) this.parcours.choisirUniversite(universite);
    await this.routeur.navigate([vers], { queryParams: params, info: AVANCE });
  }

  /** Où mène un choix, vu de la page ouverte : la même étape si elle montre ses cours, sinon sa fiche. */
  versChoix(id: string, url: string): { vers: string; params: Record<string, string> } {
    const chemin = cheminDe(url);
    return [...PAR_UNIVERSITE, '/bilan'].includes(chemin) ? { vers: chemin, params: {} } : { vers: '/universite', params: { fiche: id } };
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
