import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { APRES_DEPOT, CHARGE_ECHANGE, COORDONNATEURS, COURRIEL_CONTRATS, PREPARER, REMISE } from '@shared/mvp';
import { map } from 'rxjs';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { enClair } from '../commun/jour';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { ApercuContrat } from '../demande/apercu';
import { calendrier, evenements } from '../demande/calendrier';
import { avis, nombre } from '../demande/contrat';
import { DepotFichier } from '../demande/depot-fichier';
import { type DossierDeChoix, DossiersService } from '../demande/dossiers';
import { DossiersParChoix } from '../demande/dossiers-par-choix';
import { FormulaireContrat } from '../demande/formulaire-contrat';
import { coder, planDe } from '../demande/partage';
import { TelechargementService } from '../demande/telechargement';
import { Compteur } from '../mouvement/compteur';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { rangDe } from '../voyage/plan';
import { VoyageService } from '../voyage/voyage';

/** Le temps de lire ce qui a été vérifié avant que la pièce suivante s'ouvre. */
export const DELAI_SUITE = 2600;

/** Étape 6 : un dossier par choix, l'un après l'autre : ses pièces, et celles que le site remplit. */
@Component({
  selector: 'app-dossier',
  imports: [Compteur, RouterLink, ApercuContrat, DepotFichier, DossiersParChoix, EtatLecture, FormulaireContrat, Icone, NgTemplateOutlet, SourceLien, Suite],
  templateUrl: './dossier.html',
  styleUrl: './dossier.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeDossier {
  protected readonly parcours = inject(ParcoursService);
  protected readonly dossier = inject(DossierService);
  protected readonly dossiers = inject(DossiersService);
  protected readonly voyage = inject(VoyageService);
  private readonly messages = inject(MessagesService);
  private readonly telechargement = inject(TelechargementService);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);
  private readonly document = inject(DOCUMENT);

  protected readonly preparer = PREPARER;
  protected readonly coordonnateurs = COORDONNATEURS;
  protected readonly courriel = COURRIEL_CONTRATS;
  protected readonly remise = REMISE;
  protected readonly apres = APRES_DEPOT;
  protected readonly enClair = enClair;
  protected readonly nombre = nombre;
  protected readonly depot = this.dossiers.depot;

  /** Le dossier à l'écran : celui de l'université ouverte. */
  protected readonly ici = computed(() => this.dossiers.tous()?.find((d) => d.id === this.parcours.universite()) ?? null);
  protected readonly plusieurs = computed(() => (this.dossiers.tous()?.length ?? 0) > 1);
  /** Le dossier à finir après celui-ci, une fois celui-ci complet. */
  protected readonly suivant = computed(() => (this.ici()?.complet ? this.dossiers.prochain() : null));

  protected readonly manque = computed(() => {
    const avant = this.dossier.avantBilan();
    if (avant) return { titre: 'Rien à écrire au contrat pour l’instant', ...avant };
    const d = this.ici();
    if (!d) return null;
    if (d.contrat.lignes.length === 0) return { titre: `Aucun cours choisi pour ${d.nom}`, phrase: 'Le contrat est la liste de tes cours là-bas.', vers: '/correspondance', libelle: 'Choisir mes cours' };
    return d.manque > 0
      ? {
          titre: `Il manque ${d.manque} crédits pour ${d.nom}`,
          phrase: `Tu en as ${d.credits} : Poly en demande au moins ${CHARGE_ECHANGE.min}. Tu reviendras ici tout de suite après.`,
          vers: '/correspondance',
          libelle: 'Ajouter un cours',
        }
      : null;
  });

  protected readonly avis = computed(() => {
    const d = this.ici();
    return d ? avis(d.contrat) : [];
  });
  protected readonly dates = computed(() => {
    const d = this.ici();
    return d ? evenements(d.contrat.trimestre, this.dossiers.jour) : [];
  });

  protected readonly pieces = computed(() => this.ici()?.pieces ?? []);
  protected readonly restantes = computed(() => this.pieces().filter((p) => !p.prete));

  /** La pièce ouverte est dans l'adresse (`?piece=`) : sur téléphone, le bouton Retour revient à la liste. */
  protected readonly adresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('piece'))), { initialValue: null });
  protected readonly ouverte = computed(() => (this.adresse() === 'apres' ? null : (this.pieces().find((p) => p.id === this.adresse()) ?? this.pieces()[0] ?? null)));

  private readonly formulaire = viewChild(FormulaireContrat);
  /** L'endroit où le contrat revient, une fois signé. */
  private readonly signe = viewChild<ElementRef<HTMLElement>>('signe');
  /** Ce dossier est complet : de quoi passer au suivant, ou terminer. */
  private readonly passage = viewChild<ElementRef<HTMLElement>>('passage');
  protected readonly occupe = this.telechargement.occupe;
  protected readonly contratSigne = computed(() => this.pieces()[0]?.fichiers[0]?.bon ?? false);

  /** L'action du bas de l'écran : chaque pièce qui manque, puis le dossier du choix suivant, puis la fin. */
  protected readonly suite = computed(() => {
    const ouverte = this.ouverte();
    if (this.occupe()) return { libelle: 'Préparation…', faire: null };
    if (this.dossiers.fini() && ouverte) return { libelle: 'Terminer', faire: () => this.terminer() };
    if (this.dossiers.complet()) return { libelle: 'Télécharger mon dossier (ZIP)', faire: () => this.telechargement.tout() };
    const suivant = this.suivant();
    if (suivant) return { libelle: `Suivant : ${rangDe(suivant.numero - 1)} dossier`, faire: () => this.passer(suivant) };
    if (ouverte?.id === 'contrat' && !this.contratSigne()) return { libelle: 'Télécharger le contrat', faire: () => this.telecharger('contrat') };
    const restantes = this.restantes();
    const rang = this.pieces().findIndex((p) => p.id === ouverte?.id);
    const suivante = restantes.find((p) => this.pieces().indexOf(p) > rang) ?? restantes[0];
    return !suivante || suivante.id === ouverte?.id ? { libelle: '', faire: null } : { libelle: `Suivant : ${suivante.titre}`, faire: () => this.ouvrir(suivante.id) };
  });

  private minuterie: ReturnType<typeof setTimeout> | undefined;
  private quittee = false;

  constructor() {
    this.dossiers.demander();
    inject(GuideService).dossiers.set(this.dossiers);
    inject(DestroyRef).onDestroy(() => {
      this.quittee = true;
      clearTimeout(this.minuterie);
    });
    // On finit un dossier avant d'ouvrir le suivant, d'où qu'on vienne. Celui qui est à l'écran y reste, même si un changement
    // de coordonnées rend un contrat d'avant à refaire : la rangée du haut le montre.
    let admis: string | null = null;
    effect(() => {
      const tous = this.dossiers.tous();
      const id = this.parcours.universite();
      if (!tous?.length || id === admis) return;
      const voulu = tous.find((d) => d.id === id);
      if (voulu && !voulu.apres) {
        admis = id;
        return;
      }
      const vers = tous.find((d) => d.id === admis) ?? this.dossiers.prochain() ?? tous[0];
      const refus = admis && voulu ? `Finis d’abord le dossier du ${voulu.apres}` : null;
      untracked(() => {
        this.parcours.choisirUniversite(vers.id);
        if (refus) this.messages.dire(refus);
      });
    });
  }

  /**
   * Un fichier vient d'être vérifié : si la pièce ouverte est finie, la suivante s'ouvre toute seule. Jamais le dossier d'un
   * autre choix, ni après « Garder quand même » : l'écran changerait sous les yeux sans qu'on l'ait demandé. Quand c'était la
   * dernière, l'accueil dit que c'est fini.
   */
  protected apresFichier(geste: 'lu' | 'garde'): void {
    clearTimeout(this.minuterie);
    const [d, ouverte] = [this.ici(), this.ouverte()];
    if (!d || !ouverte?.prete) return;
    if (d.complet) {
      afterNextRender(() => this.passage()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), { injector: this.injecteur });
      // Rien ne part si la personne a changé d'avis, d'écran, ou regarde un fichier.
      if (this.dossiers.fini())
        this.minuterie = setTimeout(() => {
          if (this.dossiers.fini() && this.ouverte()?.id === ouverte.id && !this.document.querySelector('dialog[open]')) void this.terminer();
        }, DELAI_SUITE);
      return;
    }
    if (geste === 'garde') return;
    this.minuterie = setTimeout(() => {
      if (this.ouverte()?.id !== ouverte.id || this.parcours.universite() !== d.id) return;
      void this.suite().faire?.();
      this.messages.dire(`${ouverte.titre} : c’est fait`, () => void this.ouvrir(ouverte.id), 'Revenir');
    }, DELAI_SUITE);
  }

  /** Tous les dossiers sont prêts : l'accueil le dit, avec le ZIP et la date du dépôt. */
  protected async terminer(): Promise<void> {
    clearTimeout(this.minuterie);
    await this.router.navigate(['/']);
  }

  /** Ce dossier est fini : le train amène au suivant. */
  protected async passer(d: DossierDeChoix): Promise<void> {
    if (this.voyage.actif()) return;
    clearTimeout(this.minuterie);
    await this.voyage.partir(`/dossier?choix=${d.numero}`);
    if (!this.quittee) await this.changer(d, true);
  }

  /** Ouvre le dossier d'un autre choix, sur la première pièce à faire. */
  protected async changer(d: DossierDeChoix, avance = false): Promise<void> {
    this.parcours.choisirUniversite(d.id);
    // Sur téléphone, la rangée des choix est au-dessus de la liste : on y reste.
    if (avance || this.adresse()) await this.ouvrir((d.pieces.find((p) => !p.prete) ?? d.pieces[0]).id);
    await this.voyage.fini();
    this.messages.dire(`Dossier du ${d.choix} : ${d.nom}`);
  }

  private async ouvrir(piece: string): Promise<void> {
    // La même adresse compte aussi : sans elle, le voyage n'arriverait jamais.
    await this.router.navigate(['/dossier'], { queryParams: { piece }, onSameUrlNavigation: 'reload' });
    this.document.documentElement.scrollTop = 0;
  }

  protected async telecharger(quoi: 'contrat' | 'tableau'): Promise<void> {
    const d = this.ici();
    if (!d || this.occupe()) return;
    if (d.pieces.find((p) => p.id === quoi)?.aRemplir) {
      await this.ouvrir('contrat');
      afterNextRender(() => this.formulaire()?.montrerErreurs(), { injector: this.injecteur });
      this.messages.dire('Il manque des réponses au contrat');
      return;
    }
    const fait = await this.telechargement.pour(quoi, d);
    if (fait && quoi === 'contrat') this.signe()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  protected exporterDates(): void {
    const dates = this.dates();
    this.telechargement.enregistrer(new Blob([calendrier(dates, new Date())], { type: 'text/calendar' }), 'dates-echange.ics');
    this.messages.dire(`${dates.length} date${dates.length > 1 ? 's' : ''} : ouvre le fichier pour les ajouter à ton calendrier`);
  }

  protected async copierLien(): Promise<void> {
    const plan = planDe(this.parcours.profil(), this.dossier.choix(), this.parcours.universite(), this.parcours.retenus());
    const fenetre = this.document.defaultView;
    if (!plan || !fenetre) return;
    const { origin, pathname } = fenetre.location;
    try {
      await fenetre.navigator.clipboard.writeText(`${origin}${pathname}#/partage?plan=${coder(plan)}`);
      this.messages.dire('Lien copié : envoie-le, ou ouvre-le sur un autre appareil');
    } catch {
      this.messages.dire('La copie a échoué : ton navigateur la bloque');
    }
  }
}
