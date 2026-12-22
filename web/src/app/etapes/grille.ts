import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, type Exigence, REGLE_JAMAIS_AU_CONTRAT, type Source } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { donneesDe, lecture } from '../commun/lecture';
import { SourceLien } from '../commun/source';
import { DonneesService } from '../donnees/donnees';
import { GrapheGrille } from '../grille/graphe';
import {
  avertissements,
  basculer,
  choixDansLaGrille,
  coursSansCredits,
  ecartDeCharge,
  type ExigenceManquante,
  texteExigence,
  totalCredits,
} from '../grille/regles';
import { type Mode, ParcoursService } from '../parcours/parcours';

/** Étape 2 : grille de cheminement interactive. */
@Component({
  selector: 'app-grille',
  imports: [RouterLink, EtatLecture, SourceLien, GrapheGrille],
  templateUrl: './grille.html',
  styleUrl: './grille.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeGrille {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly cle = this.parcours.cleGrille;
  protected readonly lectureGrille = lecture(
    () => this.cle(),
    () => {
      const { programme, cohorte, concentration } = this.parcours.profil();
      return this.donnees.grille(programme ?? '', cohorte ?? '', concentration ?? '');
    },
  );
  protected readonly grille = computed(() => donneesDe(this.lectureGrille()));

  /** Noms du profil, pour rappeler de quelle grille il s'agit. */
  private readonly lectureCohortes = lecture(
    () => (this.cle() ? this.parcours.profil().programme : null),
    (programme) => this.donnees.cohortes(programme),
  );
  protected readonly nomProfil = computed(() => {
    const { cohorte, concentration } = this.parcours.profil();
    const c = donneesDe(this.lectureCohortes())?.find((x) => x.id === cohorte);
    const k = c?.concentrations.find((x) => x.id === concentration);
    return c && k ? `${c.libelle} · ${k.nom}` : null;
  });

  protected readonly mode = signal<Mode>('complete');
  /** Les choix gardés, limités aux cours de la grille. */
  protected readonly choix = computed(() => {
    const g = this.grille();
    return g ? choixDansLaGrille(g, this.parcours.choix()) : this.parcours.choix();
  });
  protected readonly avertissements = computed(() => {
    const g = this.grille();
    return g ? avertissements(g, this.choix()) : [];
  });
  protected readonly totalComplete = computed(() => {
    const g = this.grille();
    return g ? totalCredits(g, this.choix(), 'complete') : 0;
  });
  protected readonly totalEchange = computed(() => {
    const g = this.grille();
    return g ? totalCredits(g, this.choix(), 'echange') : 0;
  });
  protected readonly ecart = computed(() => ecartDeCharge(this.totalEchange()));
  /** Cours cochés sans crédits publiés, par mode (non comptés dans les totaux). */
  protected readonly sansCredits = computed(() => {
    const g = this.grille();
    return g
      ? { complete: coursSansCredits(g, this.choix(), 'complete'), echange: coursSansCredits(g, this.choix(), 'echange') }
      : { complete: 0, echange: 0 };
  });

  /** Dernier clic refusé (message affiché jusqu'au clic suivant), avec la règle officielle s'il y en a une. */
  protected readonly refus = signal<{ message: string; source: Source | null } | null>(null);

  protected basculer(sigle: string): void {
    const g = this.grille();
    if (!g) return;
    const r = basculer(g, this.choix(), sigle, this.mode());
    if (r.accepte) {
      this.refus.set(null);
      this.parcours.majChoix(r.choix);
    } else if (r.raison === 'prealables') {
      const manquants = r.prealables.map(texteExigence).join(' ; ');
      this.refus.set({ message: `${sigle} ne peut pas être coché « Déjà complété » : préalable manquant (${manquants}).`, source: null });
    } else {
      this.refus.set({
        message: `${sigle} ne peut jamais faire partie d’un contrat d’études hors Québec.`,
        source: REGLE_JAMAIS_AU_CONTRAT.source,
      });
    }
  }

  /** Un préalable doit être « Déjà complété » ; un corequis aussi pour un cours déjà complété, sinon coché. */
  protected texteManquante(m: ExigenceManquante, mode: Mode): string {
    if (m.exigence.type === 'credits') return `préalable de ${m.exigence.credits} crédits « Déjà complétés » pas atteint`;
    if (m.genre === 'prealable') return `préalable ${texte(m.exigence)} pas « Déjà complété »`;
    return mode === 'complete' ? `corequis ${texte(m.exigence)} pas « Déjà complété »` : `corequis ${texte(m.exigence)} pas coché aussi`;
  }
}

function texte(e: Exigence): string {
  return e.type === 'credits' ? `de ${e.credits} crédits` : texteExigence(e);
}
