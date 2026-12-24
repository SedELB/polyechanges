import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { APRES_DEPOT, COORDONNATEURS, COURRIEL_CONTRATS, type IdPiece, PIECES, PREPARER, prochainDepot } from '@shared/mvp';
import { firstValueFrom, map } from 'rxjs';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { ApercuContrat } from '../demande/apercu';
import { calendrier, evenements } from '../demande/calendrier';
import { avis, erreurs, nombre, preparerContrat } from '../demande/contrat';
import { FormulaireContrat } from '../demande/formulaire-contrat';
import { coder, planDe } from '../demande/partage';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

const FORMULAIRE_VIERGE = 'documents/contrat-etudes-hors-quebec.pdf';

/** Aujourd'hui à l'heure de l'étudiant, AAAA-MM-JJ. */
function aujourdhui(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

const jourMois = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** « 31 mai 2027 », « 1er novembre 2027 ». */
const enClair = (jour: string): string => jourMois.format(new Date(jour)).replace(/^1 /, '1er ');

/** Étape 6 : les pièces de la demande d'échange, et celles que le site remplit. */
@Component({
  selector: 'app-dossier',
  imports: [RouterLink, ApercuContrat, EtatLecture, FormulaireContrat, Icone, SourceLien, Suite],
  templateUrl: './dossier.html',
  styleUrl: './dossier.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeDossier {
  protected readonly parcours = inject(ParcoursService);
  protected readonly dossier = inject(DossierService);
  private readonly messages = inject(MessagesService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);
  private readonly document = inject(DOCUMENT);

  protected readonly preparer = PREPARER;
  protected readonly coordonnateurs = COORDONNATEURS;
  protected readonly courriel = COURRIEL_CONTRATS;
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

  /** Les pièces à réunir, et où en est chacune. */
  protected readonly pieces = computed(() => {
    const c = this.contrat();
    const reste = c ? erreurs(c) : { nom: '' };
    const projet = c?.lignes.some((l) => /^projet intégrateur/i.test(l.poly.titre) && l.poly.credits === 6) ?? false;
    const pret: Partial<Record<IdPiece, boolean>> = { contrat: Object.keys(reste).length === 0, tableau: !!c && !('nature' in reste) };
    return PIECES.filter((p) => p.id !== 'projet' || projet).map((p) => {
      const prete = p.produite ? pret[p.id] === true : this.parcours.demande().pretes.includes(p.id);
      const etat = prete ? 'Prêt' : p.id === 'guide' ? 'À signer' : p.produite ? 'À compléter' : 'À joindre';
      return { ...p, prete, etat };
    });
  });
  protected readonly pretes = computed(() => this.pieces().filter((p) => p.prete).length);

  /** La pièce ouverte est dans l'adresse (`?piece=`) : sur téléphone, le bouton Retour revient à la liste. */
  protected readonly adresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('piece'))), { initialValue: null });
  protected readonly ouverte = computed(() => (this.adresse() === 'apres' ? null : (this.pieces().find((p) => p.id === this.adresse()) ?? this.pieces()[0])));

  private readonly formulaire = viewChild(FormulaireContrat);
  protected readonly occupe = signal(false);

  protected cocher(id: IdPiece, prete: boolean): void {
    const autres = this.parcours.demande().pretes.filter((p) => p !== id);
    this.parcours.majDemande({ pretes: prete ? [...autres, id] : autres });
  }

  protected async telecharger(): Promise<void> {
    const c = this.contrat();
    if (!c || this.occupe()) return;
    const tableau = this.ouverte()?.id === 'tableau';
    const reste = erreurs(c);
    if (tableau ? 'nature' in reste : Object.keys(reste).length > 0) {
      await this.router.navigate(['/dossier'], { queryParams: { piece: 'contrat' } });
      afterNextRender(() => this.formulaire()?.montrerErreurs(), { injector: this.injecteur });
      this.messages.dire('Il manque des réponses au contrat');
      return;
    }
    this.occupe.set(true);
    try {
      // La bibliothèque PDF et le formulaire vierge ne se chargent qu'ici.
      const { remplirContrat, tableauDescriptif } = await import('../demande/pdf');
      const suffixe = `${this.parcours.universite()}-${c.trimestre.id}.pdf`;
      if (tableau) this.enregistrer(await tableauDescriptif(c), 'application/pdf', `tableau-descriptif-${suffixe}`);
      else {
        const vierge = await firstValueFrom(this.http.get(FORMULAIRE_VIERGE, { responseType: 'arraybuffer' }));
        this.enregistrer(await remplirContrat(vierge, c), 'application/pdf', `contrat-etudes-${suffixe}`);
      }
      this.messages.dire(tableau ? 'Tableau téléchargé' : 'Contrat téléchargé : il reste à le signer');
    } catch {
      this.messages.dire('Le PDF n’a pas pu être fait. Vérifie ta connexion, puis réessaie.');
    } finally {
      this.occupe.set(false);
    }
  }

  protected exporterDates(): void {
    const dates = this.dates();
    this.enregistrer(calendrier(dates, new Date()), 'text/calendar', 'dates-echange.ics');
    this.messages.dire(`${dates.length} date${dates.length > 1 ? 's' : ''} : ouvre le fichier pour les ajouter à ton calendrier`);
  }

  protected async copierLien(): Promise<void> {
    const plan = planDe(this.parcours.profil(), this.dossier.choix(), this.parcours.universite(), this.parcours.retenus());
    const fenetre = this.document.defaultView;
    if (!plan || !fenetre) return;
    const { origin, pathname } = fenetre.location;
    try {
      await fenetre.navigator.clipboard.writeText(`${origin}${pathname}#/partage?plan=${coder(plan)}`);
      this.messages.dire('Lien copié, sans tes coordonnées');
    } catch {
      this.messages.dire('La copie a échoué : ton navigateur la bloque');
    }
  }

  private enregistrer(contenu: BlobPart, type: string, nom: string): void {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const lien = this.document.createElement('a');
    lien.href = url;
    lien.download = nom;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
