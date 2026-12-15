import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { EtatLecture } from '../commun/etat-lecture';
import { donneesDe, lecture } from '../commun/lecture';
import { SourceLien } from '../commun/source';
import { DonneesService } from '../donnees/donnees';
import { ParcoursService } from '../parcours/parcours';

/** Étape 1 : programme, cohorte et concentration. */
@Component({
  selector: 'app-profil',
  imports: [EtatLecture, SourceLien],
  templateUrl: './profil.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeProfil {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);

  protected readonly lectureProgrammes = lecture(
    () => 'programmes',
    () => this.donnees.programmes(),
  );
  protected readonly programmes = computed(() => donneesDe(this.lectureProgrammes()) ?? []);

  /** Le programme choisi, s'il existe et qu'il est actif. */
  protected readonly programme = computed(
    () => this.programmes().find((p) => p.code === this.parcours.profil().programme && p.statut === 'actif') ?? null,
  );

  protected readonly lectureCohortes = lecture(
    () => this.programme()?.code ?? null,
    (code) => this.donnees.cohortes(code),
  );
  protected readonly cohortes = computed(() => donneesDe(this.lectureCohortes()) ?? []);
  protected readonly cohorte = computed(() => this.cohortes().find((c) => c.id === this.parcours.profil().cohorte) ?? null);
  protected readonly concentration = computed(
    () => this.cohorte()?.concentrations.find((c) => c.id === this.parcours.profil().concentration) ?? null,
  );

  protected choisirProgramme(code: string): void {
    this.parcours.choisirProgramme(code || null);
  }

  protected choisirCohorte(id: string): void {
    this.parcours.choisirCohorte(id || null);
  }

  protected choisirConcentration(id: string): void {
    this.parcours.choisirConcentration(id || null);
  }
}
