import { DOCUMENT } from '@angular/common';
import { computed, Injectable, inject, InjectionToken, type Signal, signal } from '@angular/core';
import { type CanActivateFn, NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';
import { MouvementService } from '../mouvement/mouvement';
import { annees } from '../commun/texte';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { type Arret, arretDe, arretsDe, AVANCE, type AvanceeDossier, type Avancement, BILAN, titreDe, voieEntre, voiesFaites } from './plan';

/** Un voyage d'un arrêt au suivant : ce que montre le plan au départ, puis à l'arrivée. */
export interface Trajet {
  voie: string;
  vers: number;
  faites: readonly string[];
  avant: readonly Arret[];
  apres: readonly Arret[];
  titre: string;
}

/** Ce qui dessine le voyage. Elle s'inscrit quand son fichier est chargé ; sans elle, on change de page comme d'habitude. */
export interface Carte {
  /** Couvre l'écran et amène le train au prochain arrêt. */
  partir(trajet: Trajet): Promise<void>;
  /** La page est prête dessous : laisse lire le titre, appelle `decouvre`, puis s'efface. */
  arriver(decouvre: () => void): Promise<void>;
  fermer(): void;
  /** Où en est le dossier de chaque université, ou `null` s'ils ne sont pas lus. Les vérifications se chargent avec la carte. */
  readonly dossiers: Signal<ReadonlyMap<string, AvanceeDossier> | null>;
}

/**
 * Le train roule-t-il entre deux étapes ? Non : il retenait la page suivante près de trois secondes à chaque étape. Le plan
 * reste ouvert à la demande, dans « Mon trajet ». `true` remet le voyage partout.
 */
export const VOYAGE_ENTRE_ETAPES = new InjectionToken<boolean>('voyage entre les étapes', { providedIn: 'root', factory: () => false });

/** « Mon trajet » montre le plan en entier ; avec `VOYAGE_ENTRE_ETAPES`, le train y roule d'une étape finie à la suivante. */
@Injectable({ providedIn: 'root' })
export class VoyageService {
  private readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly guide = inject(GuideService);
  private readonly mouvement = inject(MouvementService);
  private readonly entreEtapes = inject(VOYAGE_ENTRE_ETAPES);
  private readonly routeur = inject(Router);
  private readonly racine = inject(DOCUMENT).documentElement;
  private readonly carte = signal<Carte | null>(null);

  private readonly couvert = signal(false);
  /** Le plan couvre l'écran : la page dessous attend avant de s'animer. */
  readonly actif = this.couvert.asReadonly();
  private readonly attentes: (() => void)[] = [];

  /** « Mon trajet » est ouvert. */
  readonly ouvert = signal(false);

  private readonly url = signal(this.routeur.url);
  /** L'arrêt de la page ouverte ; hors du trajet, celui de la dernière étape. */
  readonly ici = computed(() => this.arretDe(this.url()) ?? this.arretDe(this.guide.reprise() ?? ''));
  readonly arrets = computed(() => arretsDe(this.avancement(this.ici()), this.ici()));
  readonly voies = computed(() => voiesFaites(this.avancement(this.ici()), this.ici()));

  constructor() {
    this.routeur.events.subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.url.set(e.urlAfterRedirects);
        this.ouvert.set(false);
        if (this.couvert()) void this.carte()?.arriver(() => this.decouvrir());
      } else if ((e instanceof NavigationCancel || e instanceof NavigationError) && this.couvert()) {
        this.carte()?.fermer();
        this.decouvrir();
      }
    });
  }

  inscrire(carte: Carte | null): void {
    this.carte.set(carte);
  }

  /** Montre le voyage de la page ouverte à `vers`, s'il avance d'un arrêt ; se termine quand le train y est. */
  async partir(vers: string): Promise<void> {
    const carte = this.carte();
    const trajet = carte && this.entreEtapes && !this.mouvement.reduit() ? this.trajet(this.routeur.url, vers) : null;
    if (!carte || !trajet) return;
    this.couvert.set(true);
    await carte.partir(trajet);
    // Les animations de la page qui arrive attendent que le plan s'efface (mouvement.css).
    if (this.couvert()) this.racine.dataset['voyage'] = '';
  }

  /** Attend que la page soit visible, pour y annoncer quelque chose. */
  fini(): Promise<void> {
    return this.couvert() ? new Promise((ok) => this.attentes.push(ok)) : Promise.resolve();
  }

  trajet(de: string, vers: string): Trajet | null {
    const arrivee = this.arretDe(vers);
    const voie = voieEntre(this.arretDe(de), arrivee, this.guide.choix().length);
    if (voie === null || arrivee === null) return null;
    const a = this.avancement(arrivee);
    return {
      voie,
      vers: arrivee,
      faites: voiesFaites(a, arrivee).filter((v) => !v.endsWith(`-${arrivee}`)),
      avant: arretsDe(a, null),
      apres: arretsDe(a, arrivee),
      titre: titreDe(arrivee, a.choix),
    };
  }

  private decouvrir(): void {
    this.couvert.set(false);
    delete this.racine.dataset['voyage'];
    for (const ok of this.attentes.splice(0)) ok();
  }

  private arretDe(url: string): number | null {
    return arretDe(url, this.guide.choix(), this.parcours.universite());
  }

  private avancement(ici: number | null): Avancement {
    const { dossier, guide, parcours } = this;
    const faites = dossier.faites();
    const noms = new Map(dossier.universites().map((u) => [u.id, u.nom]));
    const k = dossier.concentration();
    const faits = dossier.choix().dejaCompletes.length;
    const dossiers = this.carte()?.dossiers();
    const choix = guide.choix().map((id) => {
      const retenus = parcours.retenusDe(id);
      const cours = dossier.enEchange().filter((c) => retenus[c.sigle]).length;
      return { id, nom: noms.get(id) ?? '', cours, credits: dossier.creditsDe(id), complet: cours > 0 && guide.manqueDe(id) === 0, dossier: dossiers?.get(id) ?? null };
    });
    return {
      profil: faites.has('profil') ? (k ? `${annees(dossier.cohorte()?.id ?? '')}, ${k.nom}` : '') : null,
      grille: faites.has('grille') ? `${faits} fait${faits > 1 ? 's' : ''}, ${dossier.enEchange().length} en échange` : null,
      choix,
      bilan: ((ici ?? 0) > BILAN || guide.retour()?.vers === '/dossier') && choix.length > 0 && choix.every((c) => c.complet),
    };
  }
}

/** Avant d'ouvrir une page : si une étape vient d'être finie, le voyage la couvre. */
export const voyager: CanActivateFn = async (_, etat) => {
  const voyage = inject(VoyageService);
  if (inject(Router).currentNavigation()?.extras.info === AVANCE) await voyage.partir(etat.url);
  return true;
};
