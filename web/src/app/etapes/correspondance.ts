import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { type Correspondance, type CoursHote, LIBELLES_NON_COMPARE, raisonNonCompare } from '@shared/mvp';
import { map } from 'rxjs';
import { Aide } from '../commun/aide';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { donneesDe, ensemble } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { Suite } from '../commun/suite';
import { blocsFaisables, nombreFaisables } from '../correspondance/faisables';
import { nonComparees } from '../correspondance/non-comparees';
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
  /** Le meilleur avis (« élevée » ou « moyenne »), ou `null`. */
  meilleur: string | null;
  /** Ce qu'on lit quand rien n'est proposé. */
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

  /** Les cours de l'université qui n'ont pas été comparés (absents de toute paire), regroupés par raison. */
  protected readonly nonComparees = computed(() => {
    const fichier = donneesDe(this.dossier.lectureCoursHotes());
    return fichier ? nonComparees(fichier.cours, this.nomUniversite()) : null;
  });

  /** Les deux listes de gauche, ou `null` tant que la grille ou les correspondances manquent. */
  protected readonly listes = computed(() => {
    const g = this.dossier.grille();
    const toutes = this.dossier.correspondances();
    if (!g || !toutes || this.dossier.lectureCoursHotes() === null) return null;
    const { equivalentes } = separerCorrespondances(toutes, this.dossier.enEchange().map((c) => c.sigle));
    const recos = recommandations(toutes, g.cours.map((c) => c.sigle), this.dossier.choix());
    const ligne = (cours: CoursAffiche, paires: readonly Correspondance[]): Ligne => {
      // Les paires sont triées : la première est la meilleure.
      const meilleure = paires.find((p) => p.sigle === cours.sigle);
      return {
        cours,
        meilleur: meilleure ? avisCourt(meilleure) : null,
        sans: pourquoiNonCompare(cours) ? 'non comparé' : 'aucun équivalent trouvé',
        retenu: this.dossier.lignes().some((l) => l.cours.sigle === cours.sigle && l.retenu),
      };
    };
    return {
      mesCours: this.dossier.enEchange().map((c) => ligne(c, equivalentes)),
      aEnvisager: g.cours.filter((c) => recos.some((p) => p.sigle === c.sigle)).map((c) => ligne(c, recos)),
    };
  });

  /** Combien de cours au choix, pour les cases de la grille, ont un équivalent ici. */
  protected readonly auChoixFaisables = computed(() => {
    const options = this.dossier.options();
    const grille = this.dossier.grille();
    if (!options || !grille) return 0;
    const couverts = new Set(this.dossier.siglesCouverts(this.idUniversite() ?? ''));
    return nombreFaisables(blocsFaisables(this.dossier.cases(), options, grille, couverts, this.dossier.choix()));
  });

  /** Le meilleur équivalent de chaque cours en échange qui n'a rien de retenu ; un cours d'accueil ne sert qu'une fois. */
  protected readonly meilleurs = computed<Correspondance[]>(() => {
    const lignes = this.dossier.lignes();
    const pris = new Set(lignes.flatMap((l) => (l.retenu ? [l.retenu.paire.coursHote] : [])));
    const { equivalentes } = separerCorrespondances(this.dossier.correspondances() ?? [], lignes.map((l) => l.cours.sigle));
    return lignes.flatMap(({ cours, retenu }) => {
      const p = retenu ? undefined : equivalentes.find((x) => x.sigle === cours.sigle && !pris.has(x.coursHote));
      if (!p) return [];
      pris.add(p.coursHote);
      return [p];
    });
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
    const proche = ecartees.find((p) => p.plusProche) ?? null;
    return {
      cours,
      enEchange: l.mesCours.includes(ligne),
      raison: pourquoiNonCompare(cours),
      premiere: equivalentes[0] ?? null,
      proche,
      groupes: [
        { titre: 'Autres équivalences possibles', explication: '', paires: equivalentes.slice(1), ouvert: true },
        {
          titre: 'Cours qui ressemblent un peu',
          explication: 'Même domaine, mais le contenu principal diffère.',
          paires: aPart,
          ouvert: equivalentes.length === 0,
        },
        {
          titre: 'Écartés après relecture',
          explication:
            'Le calcul leur trouvait des notions communes, mais la relecture les juge non équivalents. Ce n’est pas un avis de Poly.',
          paires: ecartees.filter((p) => p !== proche),
          ouvert: false,
        },
      ]
        .filter((x) => x.paires.length > 0)
        // Un autre cours refait les blocs : ce qui était ouvert pour l'un ne le reste pas pour l'autre.
        .map((x) => ({ ...x, cle: `${cours.sigle}/${x.titre}` })),
    };
  });

  protected readonly avisCourt = avisCourt;
  private readonly titreDetail = viewChild<ElementRef<HTMLElement>>('titreDetail');
  private dernier: string | null = null;
  private dernierTitre: HTMLElement | null = null;

  constructor() {
    this.dossier.demanderUniversites();
    // Le nombre de cours au choix faisables arrive après les cours de la grille : il ne les retarde pas.
    effect(() => {
      if (this.listes()) untracked(() => this.dossier.demanderOptions());
    });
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

  protected retenirMeilleurs(): void {
    const avant = this.parcours.photo();
    const paires = this.meilleurs();
    for (const p of paires) this.parcours.retenir(p.sigle, p.coursHote);
    this.messages.dire(`${paires.length} cours retenus`, () => this.parcours.restaurer(avant));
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
