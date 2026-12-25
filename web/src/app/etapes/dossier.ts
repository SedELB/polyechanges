import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { APRES_DEPOT, COORDONNATEURS, COURRIEL_CONTRATS, COURRIEL_ECHANGES, type IdFichier, PIECES, PREPARER, prochainDepot, REMISE } from '@shared/mvp';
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
import { DepotFichier } from '../demande/depot-fichier';
import { cleFichier, estBon, estVerifie, extension, FichiersService } from '../demande/fichiers';
import { empreinte } from '../demande/formulaire';
import { FormulaireContrat } from '../demande/formulaire-contrat';
import { coder, planDe } from '../demande/partage';
import { controler } from '../demande/verifier/controler';
import { langueCommune, preuveDemandee } from '../demande/verifier/langue';
import { LIBELLES } from '../demande/verifier/lu';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

const FORMULAIRE_VIERGE = 'documents/contrat-etudes-hors-quebec.pdf';

/** Étape 6 : les pièces de la demande d'échange, et celles que le site remplit. */
@Component({
  selector: 'app-dossier',
  imports: [RouterLink, ApercuContrat, DepotFichier, EtatLecture, FormulaireContrat, Icone, NgTemplateOutlet, SourceLien, Suite],
  templateUrl: './dossier.html',
  styleUrl: './dossier.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeDossier {
  protected readonly parcours = inject(ParcoursService);
  protected readonly dossier = inject(DossierService);
  protected readonly fichiers = inject(FichiersService);
  private readonly messages = inject(MessagesService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);
  private readonly document = inject(DOCUMENT);

  protected readonly preparer = PREPARER;
  protected readonly coordonnateurs = COORDONNATEURS;
  protected readonly courriel = COURRIEL_CONTRATS;
  protected readonly courrielEchanges = COURRIEL_ECHANGES;
  protected readonly remise = REMISE;
  protected readonly apres = APRES_DEPOT;
  protected readonly enClair = enClair;
  protected readonly nombre = nombre;
  private readonly jour = aujourdhui();

  protected readonly manque = computed(() => {
    const avant = this.dossier.avantBilan();
    if (avant) return avant;
    if (!this.dossier.grille() || !this.dossier.correspondances() || this.dossier.lectureCoursHotes() === null) return null;
    return this.dossier.nombreRetenus() === 0
      ? { phrase: 'Choisis au moins un cours d’accueil : c’est lui qu’on écrit au contrat.', vers: '/correspondance', libelle: 'Choisir mes cours' }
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

  /** L'université à qui la lettre s'adresse : la première où un cours est retenu. */
  private readonly premierChoix = computed(() => {
    const id = this.parcours.universitesRetenues()[0] ?? this.parcours.universite();
    return this.dossier.universites().find((u) => u.id === id) ?? null;
  });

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
      langueCours: langueCommune(c?.lignes.map((l) => l.hote.langues) ?? []),
      langue: this.dossier.universite()?.moveOn?.tests?.texte ?? null,
      empreinte: this.empreinte(),
    };
    const langue = preuveDemandee(c?.lignes.map((l) => l.hote.langues) ?? [], attendu.langue);
    return PIECES.filter((p) => (p.id === 'projet' ? projet : p.id !== 'langue' || langue)).map((p) => {
      const fichiers = p.fichiers.map((id: IdFichier) => {
        const cle = cleFichier(id, universite);
        const joint = this.fichiers.tous()[cle];
        const controles = joint?.lu ? controler(id, joint.lu, attendu, joint.empreinte) : [];
        return { id, cle, libelle: LIBELLES[id], joint, controles, bon: estBon(joint, controles), verifie: estVerifie(joint, controles) };
      });
      const aRemplir = p.id === 'contrat' ? Object.keys(reste).length > 0 : p.id === 'tableau' && (!c || 'nature' in reste);
      const prete = !aRemplir && fichiers.every((f) => f.bon);
      const etat = prete
        ? fichiers.length === 0
          ? 'Prêt'
          : fichiers.every((f) => f.verifie)
            ? 'Vérifié'
            : 'Gardé par toi'
        : fichiers.some((f) => f.joint && !f.bon)
          ? 'À vérifier'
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
  protected readonly occupe = signal(false);

  /** L'action du bas de l'écran : le contrat à signer, puis chaque pièce qui manque, puis tout le dossier. */
  protected readonly suite = computed(() => {
    const ouverte = this.ouverte();
    if (this.occupe()) return { libelle: 'Préparation…', faire: null };
    if (this.complet()) return { libelle: 'Télécharger mon dossier (ZIP)', faire: () => this.telechargerDossier() };
    if (ouverte?.id === 'contrat' && !ouverte.prete) return { libelle: 'Télécharger le contrat (PDF)', faire: () => this.telecharger('contrat') };
    const restantes = this.restantes();
    const rang = this.pieces().findIndex((p) => p.id === ouverte?.id);
    const suivante = restantes.find((p) => this.pieces().indexOf(p) > rang) ?? restantes[0];
    return suivante.id === ouverte?.id
      ? { libelle: '', faire: null }
      : { libelle: `Suivant : ${suivante.titre}`, faire: () => this.ouvrir(suivante.id) };
  });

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
      const joints = this.pieces().flatMap((p) => p.fichiers.flatMap(({ id, joint }) => (joint ? [{ id, extension: extension(joint.nom), contenu: joint.contenu }] : [])));
      const paquet = nommer([...joints, { id: 'tableau', extension: 'pdf', contenu: await this.pdf('tableau', c) }]);
      const nom = `dossier-echange-${this.parcours.universite()}-${c.trimestre.id}.zip`;
      this.enregistrer(new Blob([await empaqueter(paquet)], { type: 'application/zip' }), nom);
      this.messages.dire(`Dossier téléchargé : ${paquet.length} fichiers dans ton ZIP`);
      await this.ouvrir('apres');
    });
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
