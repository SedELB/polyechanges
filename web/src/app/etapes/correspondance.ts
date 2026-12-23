import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { comparerPaires, type Correspondance, type CoursHote, LIBELLES_NON_COMPARE, placeDe, raisonNonCompare } from '@shared/mvp';
import { map } from 'rxjs';
import { Aide } from '../commun/aide';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { ensemble } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { Suite } from '../commun/suite';
import { avisCourt, PaireCours } from '../correspondance/paire';
import { recommandations, separerCorrespondances } from '../donnees/correspondances';
import type { CoursAffiche } from '../grille/auChoix';
import { basculer } from '../grille/regles';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Pourquoi un cours de Poly n'est comparé à aucun cours, ou `null`. */
function pourquoiNonCompare(cours: CoursAffiche): string | null {
  if (cours.sansComparaison) return 'Cours d’orientation : non comparé';
  const raison = raisonNonCompare(cours);
  return raison && LIBELLES_NON_COMPARE[raison];
}

/** Un cours de Poly dans la liste de gauche. */
interface Ligne {
  cours: CoursAffiche;
  /** Le meilleur avis, d'« élevée » à « très faible », ou `null` si le cours n'est pas comparé ici. */
  meilleur: string | null;
  /** Vrai pour une équivalence élevée ou moyenne. */
  solide: boolean;
  /** Ce qu'on lit sans aucun cours proposé. */
  sans: string;
  retenu: boolean;
}

/** Étape 4 : à gauche, les cours de Poly et leur meilleur résultat ; à droite, les cours d'accueil proposés. */
@Component({
  selector: 'app-correspondance',
  imports: [NgTemplateOutlet, RouterLink, Aide, EtatLecture, Icone, Suite, PaireCours],
  templateUrl: './correspondance.html',
  styleUrl: './correspondance.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeCorrespondance {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);

  protected readonly cle = this.parcours.cleGrille;
  protected readonly idUniversite = this.parcours.universite;
  protected readonly nomUniversite = computed(() => this.dossier.universite()?.nom ?? this.idUniversite() ?? '');

  /** Les correspondances et les cours d'accueil : un seul squelette, une seule erreur. */
  protected readonly lectureCours = ensemble(this.dossier.lectureCorrespondances, this.dossier.lectureCoursHotes);

  /** Les deux listes de gauche, ou `null` tant que la grille ou les correspondances manquent. */
  protected readonly listes = computed(() => {
    const g = this.dossier.grille();
    const toutes = this.dossier.correspondances();
    if (!g || !toutes || this.dossier.lectureCoursHotes() === null) return null;
    const triees = [...toutes].sort(comparerPaires);
    const recos = recommandations(toutes, g.cours.map((c) => c.sigle), this.dossier.choix());
    const ligne = (cours: CoursAffiche, paires: readonly Correspondance[]): Ligne => {
      // Les paires sont triées : la première est la meilleure.
      const meilleure = pourquoiNonCompare(cours) ? undefined : paires.find((p) => p.sigle === cours.sigle);
      return {
        cours,
        meilleur: meilleure ? avisCourt(meilleure) : null,
        solide: !!meilleure && placeDe(meilleure) === 'equivalente',
        sans: pourquoiNonCompare(cours) ? 'non comparé' : 'pas encore comparé',
        retenu: this.dossier.lignes().some((l) => l.cours.sigle === cours.sigle && l.retenu),
      };
    };
    return {
      mesCours: this.dossier.enEchange().map((c) => ligne(c, triees)),
      aEnvisager: g.cours.filter((c) => recos.some((p) => p.sigle === c.sigle)).map((c) => ligne(c, recos)),
    };
  });

  /** Le cours ouvert est dans l'adresse (`?cours=`) : le bouton Retour du navigateur revient à la liste. */
  protected readonly coursAdresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('cours'))), {
    initialValue: null,
  });

  /** Le cours de l'adresse, quand aucune des deux listes ne l'a : un autre ne prend pas sa place. */
  protected readonly absent = computed(() => {
    const l = this.listes();
    const sigle = this.coursAdresse();
    if (!l || !sigle || [...l.mesCours, ...l.aEnvisager].some((x) => x.cours.sigle === sigle)) return null;
    return { sigle, dansLaGrille: this.dossier.parSigle().has(sigle) };
  });

  /** Le cours ouvert et ses paires ; sans adresse, le premier de la liste. */
  protected readonly detail = computed(() => {
    const l = this.listes();
    const toutes = this.dossier.correspondances();
    if (!l || !toutes || this.absent()) return null;
    const lignes = [...l.mesCours, ...l.aEnvisager];
    const ligne = lignes.find((x) => x.cours.sigle === this.coursAdresse()) ?? lignes[0];
    if (!ligne) return null;
    const { cours } = ligne;
    const { equivalentes, aPart, ecartees } = separerCorrespondances(toutes, [cours.sigle]);
    // Le plus proche d'abord : c'est lui qu'on propose quand rien d'autre ne ressemble au cours.
    const tresFaibles = [...ecartees].sort((a, b) => Number(b.plusProche ?? false) - Number(a.plusProche ?? false));
    const equivalents = [...equivalentes, ...aPart];
    const raison = pourquoiNonCompare(cours);
    const [premiere, ...autres] = raison ? [] : [...equivalents, ...tresFaibles];
    return {
      cours,
      enEchange: l.mesCours.includes(ligne),
      raison,
      premiere: premiere ?? null,
      groupes: [
        { titre: 'Autres équivalences possibles', explication: '', paires: autres.filter((p) => equivalents.includes(p)), ouvert: true },
        {
          titre: 'Équivalences très faibles',
          explication: 'Ces cours n’ont presque rien en commun avec le tien.',
          paires: autres.filter((p) => tresFaibles.includes(p)),
          ouvert: false,
        },
      ]
        .filter((x) => x.paires.length > 0)
        // Un autre cours refait les blocs : ce qui était ouvert pour l'un ne le reste pas pour l'autre.
        .map((x) => ({ ...x, cle: `${cours.sigle}/${x.titre}` })),
    };
  });

  protected readonly avisCourt = avisCourt;
  private readonly routeur = inject(Router);
  private readonly titreMesCours = viewChild<ElementRef<HTMLElement>>('titreMesCours');
  private readonly titreDetail = viewChild<ElementRef<HTMLElement>>('titreDetail');
  private dernier: string | null = null;
  private dernierTitre: HTMLElement | null = null;

  constructor() {
    this.dossier.demanderUniversites();
    // Le cours ouvert par l'utilisateur reçoit le focus : il est lu, et visible sur téléphone.
    effect(() => {
      const sigle = this.coursAdresse();
      const titre = this.titreDetail();
      untracked(() => {
        if (!titre) return;
        // Le titre change d'élément entre « pas dans ta grille » et un cours : le nouveau reprend le focus.
        if (sigle && (sigle !== this.dernier || titre.nativeElement !== this.dernierTitre)) titre.nativeElement.focus();
        this.dernier = sigle;
        this.dernierTitre = titre.nativeElement;
      });
    });
  }

  protected hote(id: string): CoursHote | null {
    return this.dossier.coursHotes().get(id) ?? null;
  }

  protected estRetenu(p: Correspondance): boolean {
    return this.dossier.lignes().some((l) => l.retenu?.paire.sigle === p.sigle && l.retenu.paire.coursHote === p.coursHote);
  }

  /** Enlève un cours de l'échange, et le cours d'accueil retenu pour lui ; la case de la grille garde son cours. */
  protected retirer(sigle: string): void {
    const avant = this.parcours.photo();
    const choix = this.parcours.choix();
    this.parcours.majChoix({ ...choix, aFaireEnEchange: choix.aFaireEnEchange.filter((s) => s !== sigle) });
    this.parcours.retenir(sigle, null);
    this.messages.dire(`${sigle} retiré de l’échange`, () => this.parcours.restaurer(avant));
    if (this.coursAdresse() === sigle) void this.routeur.navigate([], { queryParams: {} });
    // Le bouton cliqué disparaît avec sa ligne : le focus reste dans la liste.
    this.titreMesCours()?.nativeElement.focus();
  }

  /** Retient le cours d'accueil (ou l'enlève) ; un cours seulement « à envisager » entre d'abord dans l'échange. */
  protected retenir(p: Correspondance): void {
    const g = this.dossier.grille();
    if (!g) return;
    const avant = this.parcours.photo();
    const code = this.hote(p.coursHote)?.code ?? p.coursHote;
    const annuler = () => this.parcours.restaurer(avant);
    if (this.estRetenu(p)) {
      this.parcours.retenir(p.sigle, null);
      this.messages.dire(`${code} n’est plus retenu`, annuler);
      return;
    }
    const choix = this.dossier.choix();
    if (!choix.aFaireEnEchange.includes(p.sigle)) {
      const r = basculer(g, choix, p.sigle, 'echange');
      if (!r.accepte) return;
      this.parcours.majChoix(r.choix);
    }
    this.parcours.retenir(p.sigle, p.coursHote);
    this.messages.dire(`${code} retenu pour ${p.sigle}`, annuler);
  }
}
