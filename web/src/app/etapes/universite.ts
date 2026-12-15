import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { TexteSource } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { donneesDe, lecture } from '../commun/lecture';
import { SourceLien } from '../commun/source';
import { DonneesService } from '../donnees/donnees';
import { ParcoursService } from '../parcours/parcours';
import { Globe } from '../universite/globe';

/** Nom français d'un pays (code ISO alpha-2), par le navigateur ; le code lui-même si le nom manque. */
function nomPays(code: string): string {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Étape 3 : choix de l'université (globe, sélecteur de pays, fiche MoveOn). */
@Component({
  selector: 'app-universite',
  imports: [EtatLecture, SourceLien, Globe],
  templateUrl: './universite.html',
  styleUrl: './universite.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeUniversite {
  private readonly donnees = inject(DonneesService);
  protected readonly parcours = inject(ParcoursService);

  protected readonly lectureUniversites = lecture(
    () => 'universites',
    () => this.donnees.universites(),
  );
  protected readonly universites = computed(() => donneesDe(this.lectureUniversites()) ?? []);
  protected readonly lesPays = computed(() =>
    [...new Set(this.universites().map((u) => u.pays))].map((code) => ({ code, nom: nomPays(code) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  );
  protected readonly sansPosition = computed(() => this.universites().filter((u) => u.coordonnees === null));

  protected readonly pays = signal<string | null>(null);
  /** Fiche ouverte : au départ, celle de l'université déjà choisie. */
  protected readonly ouverte = signal<string | null>(this.parcours.universite());
  protected readonly fiche = computed(() => this.universites().find((u) => u.id === this.ouverte()) ?? null);
  protected readonly choisie = computed(() => this.universites().find((u) => u.id === this.parcours.universite()) ?? null);

  protected readonly nomPays = nomPays;

  /** Les quatre faits de la fiche, dans l'ordre du cahier. */
  protected faits(m: { places: TexteSource | null; gpa: TexteSource | null; tests: TexteSource | null; candidats: TexteSource | null }) {
    return [
      { titre: 'Nombre de places', valeur: m.places },
      { titre: 'GPA minimum', valeur: m.gpa },
      { titre: 'Tests préalables requis (exigences linguistiques)', valeur: m.tests },
      { titre: 'Nombre de candidats', valeur: m.candidats },
    ];
  }

  protected basculerChoix(id: string): void {
    this.parcours.choisirUniversite(this.parcours.universite() === id ? null : id);
  }
}
