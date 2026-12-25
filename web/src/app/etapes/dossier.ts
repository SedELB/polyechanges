import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { afterNextRender, ApplicationRef, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { APRES_DEPOT, CHARGE_ECHANGE, COORDONNATEURS, COURRIEL_CONTRATS, type IdFichier, PIECES, PREPARER, prochainDepot, REMISE } from '@shared/mvp';
import { firstValueFrom, map } from 'rxjs';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { aujourdhui, enClair } from '../commun/jour';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { ApercuContrat } from '../demande/apercu';
import { calendrier, evenements } from '../demande/calendrier';
import { avis, type Contrat, erreurs, nombre, preparerContrat } from '../demande/contrat';
import { ContratsParChoix, type EtatContrat } from '../demande/contrats';
import { DepotFichier } from '../demande/depot-fichier';
import { cleFichier, estBon, estVerifie, extension, FichiersService } from '../demande/fichiers';
import { empreinte } from '../demande/formulaire';
import { FormulaireContrat } from '../demande/formulaire-contrat';
import type { PieceAEmpaqueter } from '../demande/paquet';
import { coder, planDe } from '../demande/partage';
import { controler } from '../demande/verifier/controler';
import { langueCommune, preuveDemandee } from '../demande/verifier/langue';
import { LIBELLES } from '../demande/verifier/lu';
import { Compteur } from '../mouvement/compteur';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';

const FORMULAIRE_VIERGE = 'documents/contrat-etudes-hors-quebec.pdf';
/** Le temps de lire ce qui a été vérifié avant que la pièce suivante s'ouvre. */
export const DELAI_SUITE = 2600;

/** Étape 6 : les pièces de la demande d'échange, et celles que le site remplit. */
@Component({
  selector: 'app-dossier',
  imports: [Compteur, RouterLink, ApercuContrat, ContratsParChoix, DepotFichier, EtatLecture, FormulaireContrat, Icone, NgTemplateOutlet, SourceLien, Suite],
  templateUrl: './dossier.html',
  styleUrl: './dossier.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeDossier {
  protected readonly parcours = inject(ParcoursService);
  protected readonly dossier = inject(DossierService);
  protected readonly fichiers = inject(FichiersService);
  protected readonly guide = inject(GuideService);
  private readonly messages = inject(MessagesService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly application = inject(ApplicationRef);

  protected readonly preparer = PREPARER;
  protected readonly coordonnateurs = COORDONNATEURS;
  protected readonly courriel = COURRIEL_CONTRATS;
  protected readonly remise = REMISE;
  protected readonly apres = APRES_DEPOT;
  protected readonly enClair = enClair;
  protected readonly nombre = nombre;
  private readonly jour = aujourdhui();

  protected readonly manque = computed(() => {
    const avant = this.dossier.avantBilan();
    if (avant) return { titre: 'Rien à écrire au contrat pour l’instant', ...avant };
    if (!this.dossier.grille() || !this.dossier.correspondances() || this.dossier.lectureCoursHotes() === null) return null;
    const nom = this.dossier.universite()?.nom ?? 'ce choix';
    if (this.dossier.nombreRetenus() === 0)
      return { titre: `Aucun cours choisi pour ${nom}`, phrase: 'Le contrat est la liste de tes cours là-bas.', vers: '/correspondance', libelle: 'Choisir mes cours' };
    const credits = this.guide.manqueDe(this.parcours.universite() ?? '');
    return credits > 0
      ? {
          titre: `Il manque ${credits} crédits pour ${nom}`,
          phrase: `Tu en as ${this.dossier.creditsRetenus()} : Poly en demande au moins ${CHARGE_ECHANGE.min}. Tu reviendras ici tout de suite après.`,
          vers: '/correspondance',
          libelle: 'Ajouter un cours',
        }
      : null;
  });

  protected readonly contrat = computed(() => {
    const universite = this.dossier.universite();
    if (!universite || !this.dossier.correspondances() || this.dossier.lectureCoursHotes()?.etat !== 'ok') return null;
    return preparerContrat({
      universite,
      nomPays: nomPays(universite.pays),
      programme: this.dossier.programme()?.nom ?? '',
      lignes: this.dossier.lignes(),
      demande: this.parcours.demande(),
      date: this.jour,
    });
  });
  protected readonly avis = computed(() => {
    const c = this.contrat();
    return c ? avis(c) : [];
  });
  protected readonly sansCours = computed(() => this.dossier.lignes().filter((l) => !l.retenu).map((l) => l.cours.sigle));

  protected readonly depot = computed(() => prochainDepot(this.parcours.demande().trimestre, this.jour));
  protected readonly dates = computed(() => {
    const c = this.contrat();
    return c ? evenements(c.trimestre, this.jour) : [];
  });

  /** Le contrat tel qu'il s'imprimerait maintenant : un contrat signé avant un changement n'est plus le bon. */
  protected readonly empreinte = computed(() => {
    const c = this.contrat();
    return c ? empreinte(c) : '';
  });

  /** L'université à qui la lettre s'adresse. */
  private readonly premierChoix = computed(() => {
    const id = this.guide.choix()[0] ?? this.parcours.universite();
    return this.dossier.universites().find((u) => u.id === id) ?? null;
  });
  /** Les universités à qui il faut un contrat : celle qui est ouverte, et tes autres choix où un cours est retenu. */
  protected readonly aContrat = computed(() => {
    const retenues = this.parcours.universitesRetenues();
    const ouverte = this.parcours.universite();
    const choix = this.guide.choix().filter((id) => retenues.includes(id));
    return ouverte && !choix.includes(ouverte) ? [...choix, ouverte] : choix;
  });

  /** Ce que le contrat dit aujourd'hui, à garder avec le fichier signé. */
  protected readonly contratDuJour = computed(() => ({ empreinte: this.empreinte(), retenus: JSON.stringify(this.parcours.retenus()) }));

  /** Les pièces à réunir, leurs fichiers vérifiés, et où en est chacune. */
  protected readonly pieces = computed(() => {
    const c = this.contrat();
    const universite = this.parcours.universite() ?? '';
    const demande = this.parcours.demande();
    const reste = c ? erreurs(c) : { nom: '' };
    const projet = c?.lignes.some((l) => /^projet intégrateur/i.test(l.poly.titre) && l.poly.credits === 6) ?? false;
    const attendu = {
      jour: this.jour,
      releve: this.depot()?.releve ?? null,
      nom: demande.nom,
      prenom: demande.prenom,
      matricule: demande.matricule,
      universite: c?.universite ?? '',
      sigles: c?.lignes.map((l) => l.hote.sigle) ?? [],
      premierChoix: this.premierChoix(),
      langueCours: this.premierChoix()?.id === universite ? langueCommune(c?.lignes.map((l) => l.hote.langues) ?? []) : null,
      langue: this.dossier.universite()?.moveOn?.tests?.texte ?? null,
      empreinte: this.empreinte(),
    };
    const langue = preuveDemandee(c?.lignes.map((l) => l.hote.langues) ?? [], attendu.langue);
    return PIECES.filter((p) => (p.id === 'projet' ? projet : p.id !== 'langue' || langue)).map((p) => {
      const cases = p.fichiers.flatMap((id): { id: IdFichier; pour: string }[] => (id === 'contrat' ? this.aContrat().map((u) => ({ id, pour: u })) : [{ id, pour: universite }]));
      const fichiers = cases.map(({ id, pour }) => {
        const cle = cleFichier(id, pour);
        const joint = this.fichiers.tous()[cle];
        // Le contrat d'un autre choix : ses cours ne sont pas chargés ici, mais on sait s'ils ont changé.
        const ailleurs = id === 'contrat' && pour !== universite;
        const change = ailleurs && joint?.retenus !== undefined && joint.retenus !== JSON.stringify(this.parcours.retenusDe(pour));
        const vu = ailleurs ? { ...attendu, sigles: [], empreinte: change ? '' : (joint?.empreinte ?? '') } : attendu;
        const controles = joint?.lu ? controler(id, joint.lu, vu, joint.empreinte) : [];
        return { id, cle, pour, libelle: LIBELLES[id], joint, controles, bon: estBon(joint, controles), verifie: estVerifie(joint, controles) };
      });
      const aRemplir = p.id === 'contrat' ? Object.keys(reste).length > 0 : p.id === 'tableau' && (!c || 'nature' in reste);
      // Un contrat signé ne suffit pas s'il n'a pas les crédits que Poly demande.
      const incomplet = p.id === 'contrat' && this.aContrat().some((u) => this.guide.manqueDe(u) > 0);
      const prete = !aRemplir && !incomplet && fichiers.every((f) => f.bon);
      const signes = fichiers.filter((f) => f.bon).length;
      const etat = prete
        ? fichiers.length === 0
          ? 'Prêt'
          : fichiers.every((f) => f.verifie)
            ? 'Vérifié'
            : 'Gardé par toi'
        : fichiers.some((f) => f.joint && !f.bon)
          ? 'À vérifier'
          : p.id === 'contrat' && signes > 0
            ? `${signes} sur ${fichiers.length}`
          : aRemplir
            ? 'À compléter'
            : p.id === 'contrat' || p.id === 'guide'
              ? 'À signer'
              : 'À ajouter';
      return { ...p, fichiers, aRemplir, prete, etat };
    });
  });
  protected readonly pretes = computed(() => this.pieces().filter((p) => p.prete).length);
  protected readonly restantes = computed(() => this.pieces().filter((p) => !p.prete));
  protected readonly complet = computed(() => this.restantes().length === 0);

  /** La pièce ouverte est dans l'adresse (`?piece=`) : sur téléphone, le bouton Retour revient à la liste. */
  protected readonly adresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('piece'))), { initialValue: null });
  protected readonly ouverte = computed(() => (this.adresse() === 'apres' ? null : (this.pieces().find((p) => p.id === this.adresse()) ?? this.pieces()[0])));

  private readonly formulaire = viewChild(FormulaireContrat);
  /** L'endroit où le contrat revient, une fois signé. */
  private readonly signe = viewChild<ElementRef<HTMLElement>>('signe');
  /** Ce contrat est prêt : de quoi passer à celui d'un autre choix. */
  private readonly passage = viewChild<ElementRef<HTMLElement>>('passage');
  protected readonly occupe = signal(false);

  /** La case du contrat de l'université ouverte ; les autres se remplissent en changeant d'université. */
  protected readonly contratIci = computed(() => this.pieces()[0].fichiers.find((f) => f.pour === this.parcours.universite()) ?? null);

  /** Un contrat par choix : où en est chacun, dans l'ordre des choix. Vide s'il n'y en a qu'un. */
  protected readonly contrats = computed((): EtatContrat[] => {
    const { fichiers } = this.pieces()[0];
    const noms = new Map(this.guide.universites().map((u) => [u.id, u.nom]));
    const ouverte = this.parcours.universite();
    if (fichiers.length < 2) return [];
    return fichiers.map((f) => {
      const manque = this.guide.manqueDe(f.pour) > 0;
      const rang = this.guide.rang(f.pour);
      return {
        id: f.pour,
        nom: noms.get(f.pour) ?? f.pour,
        choix: rang ? `${rang} choix` : 'À l’essai',
        ouvert: f.pour === ouverte,
        pret: f.bon && !manque,
        etat: manque ? 'Il manque des crédits' : f.bon ? (f.verifie ? 'Vérifié' : 'Gardé par toi') : f.joint ? 'À vérifier' : 'À signer',
      };
    });
  });
  /** Le prochain contrat à signer, dans une autre université. */
  protected readonly autreContrat = computed(() => this.contrats().find((c) => !c.pret && !c.ouvert) ?? null);

  /** L'action du bas de l'écran : le contrat à signer pour chaque choix, puis chaque pièce qui manque, puis tout le dossier. */
  protected readonly suite = computed(() => {
    const ouverte = this.ouverte();
    if (this.occupe()) return { libelle: 'Préparation…', faire: null };
    if (this.complet()) return { libelle: 'Télécharger mon dossier (ZIP)', faire: () => this.telechargerDossier() };
    if (ouverte?.id === 'contrat' && !this.contratIci()?.bon) return { libelle: 'Télécharger le contrat', faire: () => this.telecharger('contrat') };
    const autre = this.autreContrat();
    if (ouverte?.id === 'contrat' && autre) return { libelle: `Suivant : contrat du ${autre.choix}`, faire: () => this.changerDeChoix(autre.id) };
    const restantes = this.restantes();
    const rang = this.pieces().findIndex((p) => p.id === ouverte?.id);
    const suivante = restantes.find((p) => this.pieces().indexOf(p) > rang) ?? restantes[0];
    return suivante.id === ouverte?.id
      ? { libelle: '', faire: null }
      : { libelle: `Suivant : ${suivante.titre}`, faire: () => this.ouvrir(suivante.id) };
  });

  private minuterie: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.minuterie));
  }

  /**
   * Un fichier vient d'être vérifié : si la pièce ouverte est finie, la suivante s'ouvre toute seule. Jamais le contrat d'une
   * autre université, ni après « Garder quand même » : l'écran changerait sous les yeux sans qu'on l'ait demandé.
   */
  protected apresFichier(geste: 'lu' | 'garde'): void {
    clearTimeout(this.minuterie);
    const ouverte = this.ouverte();
    const finie = ouverte?.id === 'contrat' ? this.contratIci()?.bon : ouverte?.prete;
    if (!ouverte || !finie) return;
    if (this.complet()) {
      this.messages.dire('Tout est là : télécharge ton dossier');
      return;
    }
    if (ouverte.id === 'contrat' && this.autreContrat()) {
      afterNextRender(() => this.passage()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), { injector: this.injecteur });
      return;
    }
    if (geste === 'garde') return;
    const [piece, universite] = [ouverte.id, this.parcours.universite()];
    this.minuterie = setTimeout(() => {
      if (this.ouverte()?.id !== piece || this.parcours.universite() !== universite) return;
      void this.suite().faire?.();
      this.messages.dire(
        `${ouverte.titre} : c’est fait`,
        () => {
          this.parcours.choisirUniversite(universite);
          void this.ouvrir(piece);
        },
        'Revenir',
      );
    }, DELAI_SUITE);
  }

  /** Ouvre le contrat d'un autre choix, et le dit. */
  protected changerDeChoix(universite: string): void {
    const contrat = this.contrats().find((c) => c.id === universite);
    this.parcours.choisirUniversite(universite);
    if (contrat) this.messages.dire(`Contrat du ${contrat.choix} : ${contrat.nom}`);
    this.document.documentElement.scrollTop = 0;
  }

  private async ouvrir(piece: string): Promise<void> {
    await this.router.navigate(['/dossier'], { queryParams: { piece } });
    this.document.documentElement.scrollTop = 0;
  }

  protected async telecharger(quoi: 'contrat' | 'tableau'): Promise<void> {
    const c = this.contrat();
    if (!c || this.occupe()) return;
    if (this.pieces().find((p) => p.id === quoi)?.aRemplir) {
      await this.ouvrir('contrat');
      afterNextRender(() => this.formulaire()?.montrerErreurs(), { injector: this.injecteur });
      this.messages.dire('Il manque des réponses au contrat');
      return;
    }
    await this.enCours(async () => {
      const suffixe = `${this.parcours.universite()}-${c.trimestre.id}.pdf`;
      if (quoi === 'tableau') this.enregistrer(await this.pdf('tableau', c), `tableau-descriptif-${suffixe}`);
      else {
        this.enregistrer(await this.pdf('contrat', c), `contrat-etudes-${suffixe}`);
        this.signe()?.nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }
      this.messages.dire(quoi === 'tableau' ? 'Tableau téléchargé' : 'Contrat téléchargé : signe-le, puis ajoute-le ici');
    });
  }

  /** Tout le dossier dans un seul ZIP, puis ce qu'il reste à faire. */
  protected async telechargerDossier(): Promise<void> {
    const c = this.contrat();
    if (!c || !this.complet() || this.occupe()) return;
    await this.enCours(async () => {
      const { empaqueter, nommer } = await import('../demande/paquet');
      const plusieurs = this.aContrat().length > 1;
      const joints = this.pieces().flatMap((p) =>
        p.fichiers.flatMap(({ id, joint, pour }) => (joint ? [{ id, extension: extension(joint.nom), contenu: joint.contenu, ...(plusieurs && id === 'contrat' && { pour }) }] : [])),
      );
      const paquet = nommer([...joints, ...(await this.tableaux(c))]);
      const nom = `dossier-echange-${plusieurs ? '' : `${this.parcours.universite()}-`}${c.trimestre.id}.zip`;
      this.enregistrer(new Blob([await empaqueter(paquet)], { type: 'application/zip' }), nom);
      this.messages.dire(`Dossier téléchargé : ${paquet.length} fichiers dans ton ZIP`);
      await this.ouvrir('apres');
    });
  }

  /** Un tableau par université : chacune s'ouvre le temps de lire ses cours, puis on revient à celle d'avant. */
  private async tableaux(ici: Contrat): Promise<PieceAEmpaqueter[]> {
    const tous = this.aContrat();
    if (tous.length < 2) return [{ id: 'tableau', extension: 'pdf', contenu: await this.pdf('tableau', ici) }];
    const ouverte = this.parcours.universite();
    const faits: PieceAEmpaqueter[] = [];
    try {
      for (const pour of tous) {
        this.parcours.choisirUniversite(pour);
        faits.push({ id: 'tableau', extension: 'pdf', contenu: await this.pdf('tableau', await this.contratCharge()), pour });
      }
    } finally {
      this.parcours.choisirUniversite(ouverte);
    }
    return faits;
  }

  /** Le contrat de l'université qui vient de s'ouvrir, une fois ses cours lus. */
  private async contratCharge(): Promise<Contrat> {
    // Les lectures repartent tout de suite : le contrat de l'université d'avant ne passe pas pour celui-ci.
    this.application.tick();
    for (let essai = 0; essai < 200; essai++) {
      const c = this.contrat();
      if (c) return c;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('cours de l’université illisibles');
  }

  private async enCours(faire: () => Promise<void>): Promise<void> {
    this.occupe.set(true);
    try {
      await faire();
    } catch {
      this.messages.dire('Le fichier n’a pas pu être fait. Vérifie ta connexion, puis réessaie.');
    } finally {
      this.occupe.set(false);
    }
  }

  /** La bibliothèque PDF et le formulaire vierge ne se chargent qu'ici. */
  private async pdf(quoi: 'contrat' | 'tableau', c: Contrat): Promise<Blob> {
    const { remplirContrat, tableauDescriptif } = await import('../demande/pdf');
    const contenu =
      quoi === 'tableau'
        ? await tableauDescriptif(c)
        : await remplirContrat(await firstValueFrom(this.http.get(FORMULAIRE_VIERGE, { responseType: 'arraybuffer' })), c);
    return new Blob([contenu], { type: 'application/pdf' });
  }

  protected exporterDates(): void {
    const dates = this.dates();
    this.enregistrer(new Blob([calendrier(dates, new Date())], { type: 'text/calendar' }), 'dates-echange.ics');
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

  private enregistrer(contenu: Blob, nom: string): void {
    const url = URL.createObjectURL(contenu);
    const lien = this.document.createElement('a');
    lien.href = url;
    lien.download = nom;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
