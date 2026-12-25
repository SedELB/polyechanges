import { computed, Injectable, inject, signal } from '@angular/core';
import type { Correspondance, CoursHote } from '@shared/mvp';
import { donneesDe, lecture } from '../commun/lecture';
import { DonneesService, type Resultat } from '../donnees/donnees';
import { DossierService, hotesDe, lignesDe } from './dossier';
import { GuideService } from './guide';
import { ParcoursService } from './parcours';

interface CoursLus {
  paires: readonly Correspondance[];
  hotes: ReadonlyMap<string, CoursHote>;
  /** Faux si l'université n'a pas de fichier de cours : ce qui y est retenu ne se vérifie pas. */
  lus: boolean;
}

/** Les plans de tous les choix à la fois. `DossierService`, lui, ne lit que l'université ouverte. */
@Injectable({ providedIn: 'root' })
export class PlansService {
  private readonly donnees = inject(DonneesService);
  private readonly dossier = inject(DossierService);
  private readonly guide = inject(GuideService);
  private readonly parcours = inject(ParcoursService);

  private readonly demandes = signal(false);
  private readonly cle = computed(() => {
    const ids = this.guide.universites().map((u) => u.id);
    if (!this.demandes() || !this.dossier.grille() || ids.length === 0) return null;
    return JSON.stringify([ids, this.dossier.casesRemplies(), this.dossier.enEchange().some((c) => c.libre)]);
  });
  readonly lecture = lecture(this.cle, (cle) => this.lire(...(JSON.parse(cle) as [string[], boolean, boolean])));

  /** Un plan par choix, en ordre ; `null` tant que leurs cours ne sont pas lus. */
  readonly plans = computed(() => {
    const lus = donneesDe(this.lecture());
    if (!lus) return null;
    const fiches = new Map(this.dossier.universites().map((u) => [u.id, u]));
    return this.guide.universites().flatMap(({ id, rang }) => {
      const universite = fiches.get(id);
      const cours = lus.get(id);
      if (!universite || !cours) return [];
      const retenus = id === this.parcours.universite() ? this.parcours.retenus() : this.parcours.retenusDe(id);
      return [{ id, rang, universite, lignes: lignesDe(this.dossier.enEchange(), retenus, cours.paires, cours.hotes, cours.lus) }];
    });
  });

  /** À appeler par l'écran qui montre tous les choix. */
  demander(): void {
    this.dossier.demanderUniversites();
    this.demandes.set(true);
  }

  private async lire(ids: string[], avecChoix: boolean, avecLibres: boolean): Promise<Resultat<Map<string, CoursLus>>> {
    const lus = await Promise.all(
      ids.map(async (id) => {
        const [paires, compares] = await Promise.all([this.donnees.toutesCorrespondances(id, avecChoix), this.donnees.coursHotes(id)]);
        const offre = avecLibres && donneesDe(compares)?.coursLibres ? await this.donnees.coursLibres(id) : null;
        return { id, paires, compares, offre };
      }),
    );
    const erreur = lus.flatMap((l) => [l.paires, l.compares, l.offre]).find((r) => r?.etat === 'erreur');
    if (erreur?.etat === 'erreur') return erreur;
    return {
      etat: 'ok',
      donnees: new Map(
        lus.map(({ id, paires, compares, offre }) => [
          id,
          { paires: donneesDe(paires) ?? [], hotes: hotesDe(donneesDe(compares), donneesDe(offre)), lus: compares.etat === 'ok' },
        ]),
      ),
    };
  }
}
