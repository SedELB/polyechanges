import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type CoursHote, LIBELLES_NON_COMPARE, raisonNonCompare } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { donneesDe, lecture } from '../commun/lecture';
import { nonComparees } from '../correspondance/non-comparees';
import { PaireCours } from '../correspondance/paire';
import { parCours, recommandations, separerCorrespondances } from '../donnees/correspondances';
import { DonneesService } from '../donnees/donnees';
import { choixDansLaGrille } from '../grille/regles';
import { ParcoursService } from '../parcours/parcours';

/** Étape 4 : correspondance de cours pour l'université choisie et les cours « À faire en échange ». */
@Component({
  selector: 'app-correspondance',
  imports: [RouterLink, EtatLecture, PaireCours],
  templateUrl: './correspondance.html',
  styleUrl: './correspondance.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeCorrespondance {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);

  protected readonly cle = this.parcours.cleGrille;
  protected readonly idUniversite = this.parcours.universite;

  protected readonly lectureGrille = lecture(
    () => this.cle(),
    () => {
      const { programme, cohorte, concentration } = this.parcours.profil();
      return this.donnees.grille(programme ?? '', cohorte ?? '', concentration ?? '');
    },
  );
  private readonly lectureUniversites = lecture(
    () => (this.idUniversite() ? 'universites' : null),
    () => this.donnees.universites(),
  );
  protected readonly lectureCoursHotes = lecture(
    () => this.idUniversite(),
    (id) => this.donnees.coursHotes(id),
  );
  protected readonly lectureCorrespondances = lecture(
    () => this.idUniversite(),
    (id) => this.donnees.toutesCorrespondances(id),
  );

  protected readonly grille = computed(() => donneesDe(this.lectureGrille()));
  protected readonly nomUniversite = computed(
    () => donneesDe(this.lectureUniversites())?.find((u) => u.id === this.idUniversite())?.nom ?? this.idUniversite() ?? '',
  );
  private readonly coursHotes = computed(() => new Map((donneesDe(this.lectureCoursHotes())?.cours ?? []).map((c) => [c.id, c])));
  private readonly toutes = computed(() => donneesDe(this.lectureCorrespondances()));
  /** Les cours de l'université qui n'ont pas été comparés (absents de toute paire), regroupés par raison. */
  protected readonly nonComparees = computed(() => {
    const fichier = donneesDe(this.lectureCoursHotes());
    return fichier ? nonComparees(fichier.cours, this.nomUniversite()) : null;
  });

  private readonly choix = computed(() => {
    const g = this.grille();
    return g ? choixDansLaGrille(g, this.parcours.choix()) : null;
  });
  /** Les cours « À faire en échange », dans l'ordre de la grille. */
  protected readonly enEchange = computed(() => {
    const g = this.grille();
    const choix = this.choix();
    return g && choix ? g.cours.filter((c) => choix.aFaireEnEchange.includes(c.sigle)) : [];
  });

  /** Les trois listes, prêtes ou `null` tant que la grille ou les correspondances manquent. */
  protected readonly listes = computed(() => {
    const g = this.grille();
    const choix = this.choix();
    const toutes = this.toutes();
    if (!g || !choix || !toutes) return null;
    const sigles = this.enEchange().map((c) => c.sigle);
    const { auDessus, aPart, ecartees } = separerCorrespondances(toutes, sigles);
    const recos = recommandations(toutes, g.cours.map((c) => c.sigle), choix);
    return {
      auDessus: parCours(auDessus, sigles),
      aPart: parCours(aPart, sigles).filter((x) => x.paires.length > 0),
      ecartees: parCours(ecartees, sigles).filter((x) => x.paires.length > 0),
      nombreEcartees: ecartees.length,
      recommandations: parCours(recos, g.cours.map((c) => c.sigle)).filter((x) => x.paires.length > 0),
    };
  });

  protected titre(sigle: string): string {
    return this.grille()?.cours.find((c) => c.sigle === sigle)?.titre ?? '';
  }

  /** Pourquoi le cours de Poly n'est comparé à rien (projet, stage…), ou `null`. */
  protected raison(sigle: string): string | null {
    const cours = this.grille()?.cours.find((c) => c.sigle === sigle);
    const raison = cours ? raisonNonCompare(cours) : null;
    return raison ? LIBELLES_NON_COMPARE[raison] : null;
  }

  protected hote(id: string): CoursHote | null {
    return this.coursHotes().get(id) ?? null;
  }
}
