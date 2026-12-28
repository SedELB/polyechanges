import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, type FichierOptions, REGLE_JAMAIS_AU_CONTRAT } from '@shared/mvp';
import { Aide } from '../commun/aide';
import { Bulle } from '../commun/bulle';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { DUREE_MESSAGE, MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import {
  cocherCase,
  type CoursAffiche,
  dAutreOrientation,
  type Emplacement,
  emplacementsDe,
  type GrilleAffichee,
  retirer,
  seCoche,
} from '../grille/auChoix';
import { GrapheGrille, type Refus } from '../grille/graphe';
import { PanneauCase } from '../grille/panneau';
import { direPrise, prendre } from '../grille/prendre';
import { GestesService } from '../grille/gestes';
import { avertissements, basculer, basculerTrimestre, completer, type Completes, ecartDeCharge, modeDe } from '../grille/regles';
import { NOM_MODE, texteAvertissement } from '../grille/textes';
import { Trimestres } from '../grille/trimestres';
import { Compteur } from '../mouvement/compteur';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { type Mode, ParcoursService } from '../parcours/parcours';

/** Toutes les lignes de la grille, ou seulement celles de l'échange : gardé d'une visite à l'autre. */
export const CLE_RELATIONS = 'polyechanges.relations';
/** Une case au choix nomme ses cours jusqu'à ce nombre. */
const NOMMES = 5;

/** Étape 2 : grille de cheminement interactive. */
@Component({
  selector: 'app-grille',
  imports: [NgTemplateOutlet, RouterLink, Aide, Bulle, Compteur, EtatLecture, Icone, SourceLien, Suite, GrapheGrille, PanneauCase, Trimestres],
  templateUrl: './grille.html',
  styleUrl: './grille.css',
  host: { '(document:keydown)': 'touche($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeGrille {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly gestes = inject(GestesService);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);
  protected readonly telephone = inject(EcranService).telephone;

  /** Le plan (absent sur téléphone), pour le faire défiler depuis la barre. */
  protected readonly graphe = viewChild(GrapheGrille);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly cle = this.parcours.cleGrille;
  /** `?mode=echange` : on vient de Correspondance pour choisir un cours de plus. */
  protected readonly mode = signal<Mode>(inject(ActivatedRoute).snapshot.queryParamMap.get('mode') === 'echange' ? 'echange' : 'complete');

  protected readonly titre = computed(() => (this.mode() === 'complete' ? 'Qu’as-tu déjà complété ?' : 'Que feras-tu en échange ?'));

  protected readonly avertissements = computed(() => {
    const g = this.dossier.grille();
    return g ? avertissements(g, this.dossier.choix()) : [];
  });
  protected readonly ecart = computed(() => ecartDeCharge(this.dossier.creditsEchange()));
  /** Le chemin fait vers la charge minimale, de 0 à 1. */
  protected readonly partCharge = computed(() => Math.min(1, this.dossier.creditsEchange() / this.charge.min));
  /**
   * Les PDF officiels de la grille. Jusqu'en 2024, celui d'une concentration ne montre que ses trimestres à elle : la
   * filière classique, dont les autres sont identiques, est donnée à côté.
   */
  protected readonly pdfs = computed(() => {
    const g = this.dossier.grille();
    const classique = this.dossier.pdfClassique();
    if (!g) return [];
    return classique
      ? [
          { source: classique, libelle: 'Grille officielle (PDF)' },
          { source: g.pdf, libelle: `Partie ${this.dossier.concentration()?.nom ?? 'concentration'} (PDF)` },
        ]
      : [{ source: g.pdf, libelle: 'Grille officielle (PDF)' }];
  });

  /** L'emplacement dont le panneau montre les cours. */
  private readonly cleOuverte = signal<string | null>(null);
  protected readonly caseOuverte = computed(() => {
    const g = this.dossier.grille();
    const id = this.cleOuverte();
    return g && id ? (emplacementsDe(g).find((p) => p.id === id) ?? null) : null;
  });
  /** Une carte par case : la suivante arrive pendant que l'autre s'en va. */
  protected readonly panneaux = computed(() => [this.caseOuverte()].filter((p) => p !== null));
  /** Les cases d'une autre orientation que celle déjà commencée. */
  protected readonly casesAutres = computed(
    () => new Set(this.dossier.cases().filter((c) => dAutreOrientation(c, this.dossier.choix())).map((c) => c.cle)),
  );
  /**
   * Les emplacements vides qu'un clic coche tout de suite : les cours libres et, déjà complété, le projet. Quand Poly ne laisse le
   * choix qu'entre quelques cours, la case les nomme : c'est là qu'on dit lequel.
   */
  protected readonly casesLibres = computed(() => {
    const g = this.dossier.grille();
    const direct = (p: Emplacement): boolean => seCoche(p.section) && (this.horsPoly().has(p.cle) || (this.mode() === 'complete' && p.section.type === 'projet-integrateur'));
    return new Set(g && this.dossier.cases().length > 0 ? emplacementsDe(g).filter(direct).map((p) => p.id) : []);
  });
  /** Les cases au choix entre quelques cours, et lesquels. */
  protected readonly courtes = computed(
    () =>
      new Map(
        this.dossier.cases().flatMap((c): [string, string[]][] => {
          const sigles = [...new Set(c.listes.flatMap((l) => l.sigles))];
          const nommee = c.section.type === 'choix' && !c.libre && sigles.length > 1 && sigles.length <= NOMMES;
          return nommee ? [[c.cle, sigles]] : [];
        }),
      ),
  );
  /** Les cases qui acceptent n'importe quel cours de l'université d'accueil. */
  protected readonly horsPoly = computed(() => new Set(this.dossier.cases().filter((c) => c.libre).map((c) => c.cle)));
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injecteur = inject(Injector);

  /** Dernier clic refusé, affiché sur le cours concerné jusqu'au clic suivant. */
  protected readonly refus = signal<Refus | null>(null);

  protected readonly nomMode = NOM_MODE;
  protected readonly texteAvertissement = texteAvertissement;

  constructor() {
    // Les cases qui acceptent un cours libre se lisent dans la liste des cours au choix.
    this.dossier.demanderOptions();
    this.gestes.oublier();
    // Des cours cochés dans « Équivalences » : ils prennent leur place dès que la grille et ses cases sont lues.
    effect(() => {
      const [prevus, g, options] = [this.guide.prevus(), this.dossier.grille(), this.dossier.options()];
      if (prevus.length > 0 && g && options) untracked(() => this.prendre(prevus, g, options));
    });
  }

  private prendre(prevus: readonly string[], g: GrilleAffichee, options: FichierOptions): void {
    const avant = this.parcours.photo();
    const prise = prendre(g, this.dossier.cases(), options, this.dossier.choix(), prevus);
    this.guide.prevus.set([]);
    // Une grille encore vierge s'ouvre sur « Déjà complété » : c'est ce qu'il reste à dire.
    if (prise.choix.dejaCompletes.length > 0) this.mode.set('echange');
    if (prise.ajoutes.length > 0) this.parcours.majChoix(prise.choix);
    // Un cours laissé de côté : le temps de lire pourquoi.
    const duree = prise.faits.length + prise.sansPlace.length > 0 ? 2 * DUREE_MESSAGE : DUREE_MESSAGE;
    this.messages.dire(direPrise(prise), prise.ajoutes.length > 0 ? () => this.parcours.restaurer(avant) : null, 'Annuler', duree);
  }

  /** Ouvre les cours d'une case, ou de « Changer » ; un deuxième clic la referme. Une case où le cours ne compte pas se coche d'un clic. */
  protected ouvrirCase(cle: string): void {
    const g = this.dossier.grille();
    const place = g && emplacementsDe(g).find((p) => p.id === cle);
    if (place && !place.cours && this.casesLibres().has(place.id)) this.cocherCase(place, g);
    else if (this.cleOuverte() === cle) this.fermerCase();
    else this.cleOuverte.set(cle);
  }

  private cocherCase(place: Emplacement, g: GrilleAffichee): void {
    const { sigle, choix } = cocherCase(this.dossier.choix(), this.dossier.cases(), g, place, this.mode());
    this.refus.set(null);
    this.cleOuverte.set(null);
    this.gestes.faire(`${sigle} ${this.mode() === 'complete' ? 'marqué complété' : 'ajouté à l’échange'}`, choix);
    this.versLaCase(place.id);
  }

  /** Un clic sur le cours d'une case le retire, quel que soit le mode : la case redevient vide, au même endroit. */
  private viderCase(cours: CoursAffiche): void {
    this.refus.set(null);
    this.gestes.faire(`${cours.sigle} retiré`, retirer(this.dossier.choix(), [cours.sigle], this.dossier.cases()));
    this.versLaCase(`${cours.case}#${cours.rang}`);
  }

  /** Ferme le panneau et rend le focus à sa case. */
  protected fermerCase(): void {
    const cle = this.cleOuverte();
    this.cleOuverte.set(null);
    this.versLaCase(cle);
  }

  private versLaCase(cle: string | null): void {
    // Sur téléphone, rien ne prend le focus tant que le panneau couvre l'écran.
    afterNextRender(
      () => {
        const cases = [...this.hote.nativeElement.querySelectorAll<HTMLElement>('[data-case]')];
        cases.find((c) => c.dataset['case'] === cle)?.focus({ preventScroll: true });
      },
      { injector: this.injecteur },
    );
  }

  private readonly stockage = inject(DOCUMENT).defaultView?.localStorage ?? null;
  protected readonly relations = signal(this.lireRelations());
  protected montrerRelations(oui: boolean): void {
    this.relations.set(oui);
    try {
      this.stockage?.setItem(CLE_RELATIONS, oui ? 'oui' : 'non');
    } catch {
      // Stockage indisponible : le choix vaut pour cette visite seulement.
    }
  }
  private lireRelations(): boolean {
    try {
      return this.stockage?.getItem(CLE_RELATIONS) === 'oui';
    } catch {
      return false;
    }
  }

  protected choisirMode(mode: Mode): void {
    this.mode.set(mode);
    this.refus.set(null);
  }

  /** Coche tout un trimestre dans le mode choisi (et ses préalables, s'il est fait), ou le décoche s'il l'est déjà. */
  protected basculerTrimestre(sigles: string[]): void {
    const g = this.dossier.grille();
    if (!g) return;
    const mode = this.mode();
    const r = basculerTrimestre(g, this.dossier.choix(), sigles, mode);
    if (r.sigles.length === 0) {
      // Rien n'a pu être coché : le premier cours refusé dit pourquoi.
      const [premier] = r.refuses.length > 0 ? r.refuses : sigles;
      if (premier) this.basculer(premier);
      return;
    }
    const n = r.sigles.length;
    const s = n > 1 ? 's' : '';
    const fait = r.coche ? (mode === 'complete' ? `marqué${s} complété${s}` : `ajouté${s} à l’échange`) : `décoché${s}`;
    this.gestes.faire(`${n} cours ${fait}${this.direPrealables(r.ajoutes)}`, r.choix);
    const manque = 'manque' in r ? (r as Completes).manque : null;
    this.refus.set(manque ? this.refusCredits(r.refuses[0], manque) : null);
  }

  private direPrealables(ajoutes: readonly string[]): string {
    const n = ajoutes.length;
    return n === 0 ? '' : `, avec ${n > 1 ? `${n} préalables` : `son préalable ${ajoutes[0]}`}`;
  }

  private refusCredits(sigle: string, { credits, actuels }: NonNullable<Completes['manque']>): Refus {
    return { sigle, message: `${sigle} se fait après ${credits} crédits : tu en as coché ${actuels} « Déjà complété ».`, source: null };
  }

  protected basculer(sigle: string): void {
    const g = this.dossier.grille();
    if (!g) return;
    const pose = g.cours.find((c) => c.sigle === sigle && c.case);
    if (pose) return this.viderCase(pose);
    const choix = this.dossier.choix();
    this.messages.fermer();
    // Un cours fait : ses préalables le sont aussi, ils se cochent avec lui.
    if (this.mode() === 'complete' && modeDe(sigle, choix) !== 'complete') {
      const r = completer(g, choix, [sigle]);
      if (r.sigles.length > 0) this.gestes.faire(`${sigle} marqué complété${this.direPrealables(r.ajoutes)}`, r.choix);
      this.refus.set(r.manque ? this.refusCredits(sigle, r.manque) : null);
      return;
    }
    const r = basculer(g, choix, sigle, this.mode());
    if (r.accepte) {
      this.refus.set(null);
      this.gestes.faire(modeDe(sigle, r.choix) === null ? `${sigle} décoché` : `${sigle} ajouté à l’échange`, r.choix);
      return;
    }
    this.refus.set({ sigle, message: `${sigle} ne peut jamais faire partie d’un contrat d’études hors Québec.`, source: REGLE_JAMAIS_AU_CONTRAT.source });
  }

  protected annuler(): void {
    this.refus.set(null);
    this.gestes.annuler();
  }

  /** Ctrl+Z (ou ⌘Z) défait le dernier geste, sauf dans un champ, ou si un message propose déjà d'annuler autre chose. */
  protected touche(e: KeyboardEvent): void {
    if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.defaultPrevented) return;
    const champ = (e.target as Element | null)?.closest?.('input:not([type="radio"], [type="checkbox"]), textarea');
    if (champ || this.messages.courant()?.annuler || !this.gestes.dernier()) return;
    e.preventDefault();
    this.annuler();
  }

  /** Le mode suivant est la suite logique : ce qui est fait d'abord, puis ce qu'on part faire. */
  protected versEchange(): void {
    this.choisirMode('echange');
    this.hote.nativeElement.querySelector<HTMLInputElement>('input[value="echange"]')?.focus({ preventScroll: true });
  }
}
