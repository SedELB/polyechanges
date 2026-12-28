import { ChangeDetectionStrategy, Component, computed, type ElementRef, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CoursPolyResume, FichierEquivalences } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { donneesDe, lecture } from '../commun/lecture';
import { Pages, tranche } from '../commun/pages';
import { AVIS, HORS_LISTE } from '../correspondance/avis';
import { DonneesService, type Resultat } from '../donnees/donnees';
import { Fluide } from '../mouvement/fluide';
import { DossierService, nomPays } from '../parcours/dossier';
import { classer, precisions } from './classer';

/** Où faire plusieurs cours de Poly ensemble : une ligne par université, un arrêt par cours, plein s'il s'y fait. */
@Component({
  selector: 'app-plusieurs',
  imports: [EtatLecture, Fluide, Icone, Pages, RouterLink],
  templateUrl: './plusieurs.html',
  styleUrl: './plusieurs.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Plusieurs {
  private readonly donnees = inject(DonneesService);
  protected readonly dossier = inject(DossierService);

  /** Les cours choisis, dans l'ordre où ils l'ont été. */
  readonly cours = input.required<CoursPolyResume[]>();
  readonly pays = input<string | null>(null);
  readonly enFrancais = input(false);
  /** L'université déjà choisie, et ce que son bouton dit alors. */
  readonly choisie = input<string | null>(null);
  readonly suite = input('');
  readonly retirer = output<string>();
  readonly choisir = output<{ id: string; nom: string }>();

  protected readonly lecture = lecture(
    () => this.cours().map((c) => c.sigle).join(','),
    (sigles) => this.lire(sigles.split(',')),
  );
  /** Ce qui est lu reste à l'écran pendant qu'un cours de plus arrive. */
  private readonly fichiers = linkedSignal<Map<string, FichierEquivalences> | null, Map<string, FichierEquivalences> | null>({
    source: () => donneesDe(this.lecture()),
    computation: (lus, avant) => lus ?? avant?.value ?? null,
  });
  protected readonly attend = computed(() => this.fichiers() === null || this.lecture()?.etat === 'erreur');

  private readonly universites = computed(() => new Map(this.dossier.universites().map((u) => [u.id, u])));
  protected readonly classees = computed(() => {
    const fichiers = this.fichiers();
    if (!fichiers) return [];
    return classer(this.cours(), fichiers, this.enFrancais())
      .map((u) => ({ ...u, manque: u.lignes.filter((l) => !l.bon).map((l) => l.cours.sigle).join(', '), nom: this.universites().get(u.id)?.nom ?? u.id, pays: this.universites().get(u.id)?.pays ?? '' }))
      .filter((u) => !this.pays() || u.pays === this.pays());
  });
  private readonly demande = computed(() => [...this.cours().map((c) => c.sigle), this.pays(), this.enFrancais()].join());
  protected readonly page = linkedSignal({ source: this.demande, computation: () => 0 });
  protected readonly visibles = computed(() => tranche(this.classees(), this.page()));

  /** La réponse en une phrase. */
  protected readonly reponse = computed(() => {
    const total = this.cours().length;
    const meilleur = this.classees().at(0)?.bons ?? 0;
    if (meilleur === 0) return 'Aucune bonne équivalence avec ces filtres.';
    const n = this.classees().filter((u) => u.bons === meilleur).length;
    const ou = `${n} université${n > 1 ? 's' : ''}`;
    return meilleur === total ? `Les ${total} se font ensemble dans ${ou}.` : `Aucune université ne les a tous : au mieux ${meilleur} sur ${total}, dans ${ou}.`;
  });

  protected readonly avis = AVIS;
  protected readonly horsListe = HORS_LISTE;
  protected readonly nomPays = nomPays;
  protected readonly precisions = precisions;
  private readonly titre = viewChild.required<ElementRef<HTMLElement>>('titre');

  /** « Voir où les faire » : la réponse est lue, et visible. */
  montrer(): void {
    this.titre().nativeElement.focus();
  }

  private async lire(sigles: readonly string[]): Promise<Resultat<Map<string, FichierEquivalences>>> {
    const lus = await Promise.all(sigles.map((s) => this.donnees.equivalencesDe(s)));
    const erreur = lus.find((r) => r.etat === 'erreur');
    return erreur ?? { etat: 'ok', donnees: new Map(lus.flatMap((r) => (r.etat === 'ok' ? [[r.donnees.sigle, r.donnees] as const] : []))) };
  }
}
