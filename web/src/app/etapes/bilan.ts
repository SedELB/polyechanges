import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, PROCHAINE_DEMARCHE, QUI_DECIDE } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { avisRelecture, HORS_LISTE } from '../correspondance/paire';
import { ecartDeCharge } from '../grille/regles';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Étape 5 : le plan d'échange, à garder ou à imprimer. */
@Component({
  selector: 'app-bilan',
  imports: [RouterLink, EtatLecture, Icone, SourceLien, Suite],
  templateUrl: './bilan.html',
  styleUrl: './bilan.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeBilan {
  private readonly parcours = inject(ParcoursService);
  private readonly fenetre = inject(DOCUMENT).defaultView;
  protected readonly dossier = inject(DossierService);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly demarche = PROCHAINE_DEMARCHE;
  protected readonly quiDecide = QUI_DECIDE;
  protected readonly horsListe = HORS_LISTE;
  protected readonly ecart = computed(() => ecartDeCharge(this.dossier.creditsEchange()));

  /** Ce qui manque avant de pouvoir faire un bilan, ou `null`. */
  protected readonly manque = computed(() => {
    if (!this.parcours.cleGrille()) return { phrase: 'Commence par ton profil : il donne ta grille.', vers: '/profil', libelle: 'Compléter mon profil' };
    if (!this.parcours.universite()) return { phrase: 'Il manque l’université où tu veux aller.', vers: '/universite', libelle: 'Choisir une université' };
    if (this.dossier.grille() && this.dossier.enEchange().length === 0)
      return { phrase: 'Coche au moins un cours « À faire en échange ».', vers: '/grille', libelle: 'Ouvrir ma grille' };
    return null;
  });

  protected readonly retenus = computed(() =>
    this.dossier.lignes().flatMap(({ cours, retenu }) => (retenu ? [{ cours, ...retenu, avis: avisRelecture(retenu.paire) }] : [])),
  );
  protected readonly sans = computed(() => this.dossier.lignes().filter((l) => !l.retenu));
  protected readonly creditsRetenus = computed(() => this.retenus().reduce((t, r) => t + (r.cours.credits ?? 0), 0));

  /** Cours d'accueil retenus pour plusieurs cours de Poly. */
  protected readonly doublons = computed(() => {
    const pour = new Map<string, string[]>();
    for (const r of this.retenus()) {
      const code = r.hote?.code ?? r.paire.coursHote;
      pour.set(code, [...(pour.get(code) ?? []), r.cours.sigle]);
    }
    return [...pour].filter(([, sigles]) => sigles.length > 1).map(([code, sigles]) => ({ code, sigles: sigles.join(' et ') }));
  });

  /** La fiche MoveOn : une seule source pour ses quatre faits. */
  protected readonly sourceMoveOn = computed(() => {
    const m = this.dossier.universite()?.moveOn;
    return (m?.places ?? m?.gpa ?? m?.tests ?? m?.candidats)?.source ?? null;
  });

  protected readonly nomPays = nomPays;

  protected imprimer(): void {
    this.fenetre?.print();
  }
}
