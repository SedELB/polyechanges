import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  type Apercu,
  developper,
  type Cohorte,
  type Correspondance,
  type CoursPolyResume,
  type CouvertureUniversite,
  FICHIERS,
  type FichierCorrespondancesAbrege,
  type FichierCoursHotes,
  type FichierCoursLibres,
  type FichierEquivalences,
  type FichierOptions,
  type Grille,
  type MotsDuCours,
  type Programme,
  type Universite,
} from '@shared/mvp';
import { type CorrespondancesSeparees, recommandations, separerCorrespondances } from './correspondances';

/**
 * Résultat d'une lecture : les données, ou un fichier absent (l'interface affiche « Non disponible »), ou une
 * erreur (fichier illisible, réseau).
 */
export type Resultat<T> = { etat: 'ok'; donnees: T } | { etat: 'absent' } | { etat: 'erreur'; message: string };

/** Dossier des données, relatif au `base href` du site (`web/public/data/` dans le dépôt). */
export const DOSSIER_DONNEES = 'data/';

function transformer<T, U>(resultat: Resultat<T>, f: (donnees: T) => U): Resultat<U> {
  return resultat.etat === 'ok' ? { etat: 'ok', donnees: f(resultat.donnees) } : resultat;
}

/**
 * Accès aux fichiers JSON statiques écrits par le pipeline (contrat : `shared/mvp`). Lecture seule ; un fichier
 * absent donne `{ etat: 'absent' }`, jamais une exception.
 */
@Injectable({ providedIn: 'root' })
export class DonneesService {
  private readonly http = inject(HttpClient);
  /** Fichiers déjà lus : ils ne changent pas pendant une visite. Une lecture en erreur n'est pas gardée. */
  private readonly lus = new Map<string, Promise<Resultat<unknown>>>();

  programmes(): Promise<Resultat<Programme[]>> {
    return this.lire(() => FICHIERS.programmes());
  }

  /** Cohortes d'un programme, chacune avec ses concentrations. */
  cohortes(programme: string): Promise<Resultat<Cohorte[]>> {
    return this.lire(() => FICHIERS.cohortes(programme));
  }

  grille(programme: string, cohorte: string, concentration: string): Promise<Resultat<Grille>> {
    return this.lire(() => FICHIERS.grille(programme, cohorte, concentration));
  }

  /** Les cours au choix d'un programme, et les listes officielles des cases de ses grilles. */
  options(programme: string): Promise<Resultat<FichierOptions>> {
    return this.lire(() => FICHIERS.options(programme));
  }

  /** Toutes les universités partenaires, tous pays confondus. */
  universites(): Promise<Resultat<Universite[]>> {
    return this.lire(() => FICHIERS.universites());
  }

  /** Universités d'un pays (code ISO alpha-2). */
  async universitesDuPays(pays: string): Promise<Resultat<Universite[]>> {
    return transformer(await this.lire<Universite[]>(() => FICHIERS.universites()), (u) => u.filter((x) => x.pays === pays));
  }

  /** Fiche d'une université ; `absent` si le fichier ou l'université manque. */
  async universite(id: string): Promise<Resultat<Universite>> {
    const resultat = await this.lire<Universite[]>(() => FICHIERS.universites());
    if (resultat.etat !== 'ok') return resultat;
    const trouvee = resultat.donnees.find((u) => u.id === id);
    return trouvee ? { etat: 'ok', donnees: trouvee } : { etat: 'absent' };
  }

  coursHotes(universite: string): Promise<Resultat<FichierCoursHotes>> {
    return this.lire(() => FICHIERS.coursHotes(universite));
  }

  /** Toute l'offre d'une université qui la publie, pour les cours libres. */
  coursLibres(universite: string): Promise<Resultat<FichierCoursLibres>> {
    return this.lire(() => FICHIERS.coursLibres(universite));
  }

  /** Correspondances d’une université pour les sigles « À faire en échange », séparées selon l’avis de la relecture. */
  async correspondances(universite: string, sigles: readonly string[]): Promise<Resultat<CorrespondancesSeparees>> {
    return transformer(await this.lireCorrespondances(universite), (c) => separerCorrespondances(c, sigles));
  }

  /** Équivalences proposées pour les cours de la grille ni choisis ni déjà complétés. */
  async recommandations(
    universite: string,
    grille: Grille,
    choix: { dejaCompletes: readonly string[]; aFaireEnEchange: readonly string[] },
  ): Promise<Resultat<Correspondance[]>> {
    const sigles = grille.cours.map((c) => c.sigle);
    return transformer(await this.lireCorrespondances(universite), (c) => recommandations(c, sigles, choix));
  }

  /**
   * Toutes les correspondances calculées pour une université (à filtrer avec `correspondances.ts`) ; celles des cours au
   * choix, dans un fichier à part, seulement si `avecChoix`.
   */
  async toutesCorrespondances(universite: string, avecChoix = false): Promise<Resultat<Correspondance[]>> {
    const [grille, choix] = await Promise.all([
      this.lireCorrespondances(universite),
      avecChoix ? this.lireCorrespondances(universite, FICHIERS.correspondancesAuChoix) : null,
    ]);
    if (choix?.etat === 'erreur') return choix;
    return transformer(grille, (paires) => (choix?.etat === 'ok' ? [...paires, ...choix.donnees] : paires));
  }

  /** Les notions et les équivalents de chaque cours de Poly, pour les chercher. */
  recherche(): Promise<Resultat<Record<string, MotsDuCours>>> {
    return this.lire(() => FICHIERS.recherche());
  }

  /** Tous les cours de Poly, avec le nombre de leurs équivalents. */
  equivalences(): Promise<Resultat<CoursPolyResume[]>> {
    return this.lire(() => FICHIERS.equivalences());
  }

  /** Les équivalents d'un cours de Poly, toutes universités confondues. */
  equivalencesDe(sigle: string): Promise<Resultat<FichierEquivalences>> {
    return this.lire(() => FICHIERS.equivalencesDe(sigle));
  }

  /** Par université : cours lus, et cours de Poly qui y ont un équivalent. */
  couverture(): Promise<Resultat<Record<string, CouvertureUniversite>>> {
    return this.lire(() => FICHIERS.couverture());
  }

  /** Combien d'universités, de pays et d'universités comparées. */
  apercu(): Promise<Resultat<Apercu>> {
    return this.lire(() => FICHIERS.apercu());
  }

  private async lireCorrespondances(universite: string, chemin = FICHIERS.correspondances): Promise<Resultat<Correspondance[]>> {
    const fichier = await this.lire<FichierCorrespondancesAbrege>(() => chemin(universite));
    return transformer(fichier, (f) => developper(f).correspondances);
  }

  private lire<T>(cheminDe: () => string): Promise<Resultat<T>> {
    let chemin: string;
    try {
      chemin = cheminDe();
    } catch {
      // Un choix enregistré illisible donne un identifiant invalide : aucun fichier ne lui correspond.
      return Promise.resolve({ etat: 'absent' });
    }
    const deja = this.lus.get(chemin);
    if (deja) return deja as Promise<Resultat<T>>;
    const lecture = this.telecharger<T>(chemin);
    this.lus.set(chemin, lecture);
    void lecture.then((r) => {
      if (r.etat === 'erreur') this.lus.delete(chemin);
    });
    return lecture;
  }

  private async telecharger<T>(chemin: string): Promise<Resultat<T>> {
    try {
      return { etat: 'ok', donnees: await firstValueFrom(this.http.get<T>(DOSSIER_DONNEES + chemin)) };
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 404) return { etat: 'absent' };
      return { etat: 'erreur', message: e instanceof HttpErrorResponse ? `${chemin} : ${e.message}` : `${chemin} : ${String(e)}` };
    }
  }
}
