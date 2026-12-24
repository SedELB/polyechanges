import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, comparerPaires, type Correspondance, type CoursHote, LIBELLES_NON_COMPARE, placeDe, raisonNonCompare } from '@shared/mvp';
import { map } from 'rxjs';
import { Aide } from '../commun/aide';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { ensemble } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { Suite } from '../commun/suite';
import { type CoursLibre, CoursLibres } from '../correspondance/libres';
import { avisCourt, PaireCours } from '../correspondance/paire';
import { coursRecommandes, type Recommande } from '../correspondance/recommandes';
import { separerCorrespondances } from '../donnees/correspondances';
import { type CoursAffiche, poser, retirer } from '../grille/auChoix';
import { titreSection } from '../grille/disposition';
import { basculer } from '../grille/regles';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Pourquoi un cours de Poly n'est comparé à aucun cours, ou `null`. */
function pourquoiNonCompare(cours: CoursAffiche): string | null {
  if (cours.sansComparaison) return 'Cours d’orientation : non comparé';
  const raison = raisonNonCompare(cours);
  return raison && LIBELLES_NON_COMPARE[raison];
}

/** Les recommandations montrées d'abord, et les crédits d'un cours : une case « Choisir un autre cours » par cours manquant. */
const PREMIERES = 6;
const CREDITS_D_UN_COURS = 3;

/** Un cours de Poly dans la liste de gauche. */
interface Ligne {
  cours: CoursAffiche;
  /** Le meilleur avis, d'« élevée » à « très faible », ou `null` si le cours n'est pas comparé ici. */
  meilleur: string | null;
  /** Vrai pour une équivalence élevée ou moyenne. */
  solide: boolean;
  /** Ce qu'on lit sans aucun cours proposé. */
  sans: string;
  /** Sous le sigle : le titre du cours, ou le cours d'accueil retenu pour un cours libre. */
  titre: string;
  retenu: boolean;
}

/**
 * Étape 4 : à gauche, les cours de Poly et leur meilleur résultat, puis les cours d'accueil recommandés ; à droite, les
 * cours d'accueil proposés.
 */
@Component({
  selector: 'app-correspondance',
  imports: [NgTemplateOutlet, RouterLink, Aide, CoursLibres, EtatLecture, Icone, Suite, PaireCours],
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
    if (!g || !toutes || this.dossier.lectureCoursHotes() === null || this.dossier.lectureOptions() === null) return null;
    const triees = [...toutes].sort(comparerPaires);
    const lignes = this.dossier.lignes();
    const mesCours = lignes.map(({ cours, retenu }): Ligne => {
      // Les paires sont triées : la première est la meilleure.
      const meilleure = pourquoiNonCompare(cours) ? undefined : triees.find((p) => p.sigle === cours.sigle);
      return {
        cours,
        meilleur: meilleure ? avisCourt(meilleure) : null,
        solide: !!meilleure && placeDe(meilleure) === 'equivalente',
        sans: cours.libre ? '' : pourquoiNonCompare(cours) ? 'non comparé' : 'pas encore comparé',
        titre: cours.libre && retenu ? `${retenu.hote?.code ?? retenu.coursHote} ${retenu.hote?.titre ?? ''}`.trim() : cours.titre,
        retenu: !!retenu,
      };
    });
    const retenus = new Set(lignes.flatMap((l) => (l.retenu ? [l.retenu.coursHote] : [])));
    return { mesCours, recommandes: coursRecommandes(toutes, g, this.dossier.choix(), this.dossier.cases(), this.dossier.options(), retenus) };
  });

  /** Toutes les recommandations, ou les premières et celle qui est ouverte. */
  protected readonly toutes = signal(false);
  protected readonly recommandesVisibles = computed(() =>
    (this.listes()?.recommandes ?? []).filter((r, i) => this.toutes() || i < PREMIERES || r.cours.sigle === this.coursAdresse()),
  );

  /** Les crédits qui manquent pour partir, et une case par cours à choisir. */
  protected readonly manque = computed(() => {
    const credits = CHARGE_ECHANGE.min - this.dossier.creditsEchange();
    return credits > 0 ? { credits, cases: Array.from({ length: Math.ceil(credits / CREDITS_D_UN_COURS) }, (_, i) => i + 1) } : null;
  });
  protected readonly charge = CHARGE_ECHANGE;

  /**
   * Pour un cours libre : les cours d'ici, sans ceux qui valent déjà un cours de la grille ni ceux déjà retenus. Ceux qui
   * sont annoncés en anglais viennent d'abord ; ceux qui partagent le domaine d'un cours de la grille, en dernier.
   */
  protected readonly coursLibres = computed(() => {
    const paires = (this.dossier.correspondances() ?? []).filter((p) => this.dossier.parSigle().has(p.sigle));
    const pris = new Set([
      ...paires.filter((p) => placeDe(p) === 'equivalente').map((p) => p.coursHote),
      ...this.dossier.lignes().flatMap((l) => (l.retenu ? [l.retenu.coursHote] : [])),
    ]);
    const proches = new Map(paires.filter((p) => p.relecture?.jugement === 'faible').map((p) => [p.coursHote, p.sigle]));
    const offerts = new Map(this.dossier.offre()?.departements.flatMap((d) => d.cours.map((offert) => [offert.id, { offert, departement: d.nom }])));
    // Un cours que la liste officielle n'a plus garde le département de ses voisins : « CS. » pour l'informatique.
    const prefixes = new Map([...offerts].map(([id, o]) => [id.split('.')[0], o.departement]));
    const rang = (c: CoursLibre): number => (c.proche ? 3 : !offerts.size || c.offert?.anglais || c.offert?.francais ? 0 : c.offert ? 1 : 2);
    return [...this.dossier.coursHotes().values()]
      .filter((h) => h.comparaison !== 'cycles-superieurs-fermes' && !pris.has(h.id))
      .map((hote): CoursLibre => {
        const o = offerts.get(hote.id);
        const semblable = o?.offert.semblables?.find((s) => this.dossier.parSigle().has(s));
        return {
          hote,
          proche: proches.get(hote.id) ?? semblable ?? null,
          offert: o?.offert ?? null,
          departement: o?.departement ?? prefixes.get(hote.id.split('.')[0]) ?? null,
        };
      })
      .sort((a, b) => rang(a) - rang(b));
  });

  /** Le cours ouvert est dans l'adresse (`?cours=`) : le bouton Retour du navigateur revient à la liste. */
  protected readonly coursAdresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('cours'))), {
    initialValue: null,
  });

  /** Le cours de l'adresse, quand aucune des deux listes ne l'a : un autre ne prend pas sa place. */
  protected readonly absent = computed(() => {
    const l = this.listes();
    const sigle = this.coursAdresse();
    if (!l || !sigle || [...l.mesCours, ...l.recommandes].some((x) => x.cours.sigle === sigle)) return null;
    return { sigle, dansLaGrille: this.dossier.parSigle().has(sigle) };
  });

  /** Le cours ouvert et ses paires ; sans adresse, le premier de la liste. */
  protected readonly detail = computed(() => {
    const l = this.listes();
    const toutes = this.dossier.correspondances();
    if (!l || !toutes || this.absent()) return null;
    const ouvert = (x: { cours: CoursAffiche }) => x.cours.sigle === this.coursAdresse();
    const reco = l.recommandes.find(ouvert) ?? (l.mesCours.length === 0 ? l.recommandes[0] : undefined);
    const cours = (l.mesCours.find(ouvert) ?? reco ?? l.mesCours[0])?.cours;
    if (!cours) return null;
    const { equivalentes, aPart, ecartees } = separerCorrespondances(toutes, [cours.sigle]);
    // Le plus proche d'abord : c'est lui qu'on propose quand rien d'autre ne ressemble au cours.
    const tresFaibles = [...ecartees].sort((a, b) => Number(b.plusProche ?? false) - Number(a.plusProche ?? false));
    const equivalents = [...equivalentes, ...aPart];
    const raison = pourquoiNonCompare(cours);
    const [premiere, ...autres] = raison ? [] : [...equivalents, ...tresFaibles];
    return {
      cours,
      retenuLibre: cours.libre ? (this.dossier.lignes().find((x) => x.cours.sigle === cours.sigle)?.retenu?.hote ?? null) : null,
      note: reco ? this.noteDe(reco) : '',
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
    this.dossier.demanderRecommandations();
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
    return this.dossier.lignes().some((l) => l.cours.sigle === p.sigle && l.retenu?.coursHote === p.coursHote);
  }

  /** Ce que « Retenir » fait de plus pour un cours qui n'est pas encore dans l'échange. */
  private noteDe({ cours, place }: Recommande): string {
    return place
      ? `${cours.sigle} prendra une case « ${titreSection(place.laCase.section)} » de ta grille, en échange.`
      : `${cours.sigle} sera ajouté à tes cours en échange.`;
  }

  /**
   * Enlève un cours de l'échange, et le cours d'accueil retenu pour lui ; la case de la grille garde son cours, sauf un
   * cours libre, qui n'existe qu'en échange.
   */
  protected retirer(sigle: string): void {
    const avant = this.parcours.photo();
    const choix = this.parcours.choix();
    const libre = this.dossier.parSigle().get(sigle)?.libre;
    this.parcours.majChoix(
      libre ? retirer(choix, [sigle], this.dossier.cases()) : { ...choix, aFaireEnEchange: choix.aFaireEnEchange.filter((s) => s !== sigle) },
    );
    this.parcours.retenir(sigle, null);
    this.messages.dire(`${sigle} retiré de l’échange`, () => this.parcours.restaurer(avant));
    if (this.coursAdresse() === sigle) void this.routeur.navigate([], { queryParams: {} });
    // Le bouton cliqué disparaît avec sa ligne : le focus reste dans la liste.
    this.titreMesCours()?.nativeElement.focus();
  }

  /** Retient un cours d'accueil pour un cours libre, ou enlève celui qui l'est. */
  protected retenirLibre(sigle: string, id: string): void {
    const avant = this.parcours.photo();
    const enleve = this.parcours.retenus()[sigle] === id;
    this.parcours.retenir(sigle, enleve ? null : id);
    const code = this.hote(id)?.code ?? id;
    this.messages.dire(enleve ? `${code} n’est plus retenu` : `${code} retenu pour ${sigle}`, () => this.parcours.restaurer(avant));
    // Le bouton cliqué disparaît avec sa ligne : le focus reste dans le détail.
    this.titreDetail()?.nativeElement.focus();
  }

  /** Retient le cours d'accueil (ou l'enlève) ; un cours recommandé entre d'abord dans l'échange, et dans sa case. */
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
    const place = this.listes()?.recommandes.find((r) => r.cours.sigle === p.sigle)?.place;
    if (place) {
      this.parcours.majChoix(poser(choix, place.laCase, place.option, place.orientation, place.emplacement.rang));
    } else if (!choix.aFaireEnEchange.includes(p.sigle)) {
      const r = basculer(g, choix, p.sigle, 'echange');
      if (!r.accepte) return;
      this.parcours.majChoix(r.choix);
    }
    this.parcours.retenir(p.sigle, p.coursHote);
    this.messages.dire(`${code} retenu pour ${p.sigle}`, annuler);
  }
}
