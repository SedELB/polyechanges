import { afterNextRender, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, Injector, linkedSignal, untracked, viewChild } from '@angular/core';
import { Bulle } from '../commun/bulle';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, comparerPaires, type Correspondance, type CoursHote, LIBELLES_NON_COMPARE, PAYS_ECTS, placeDe, raisonNonCompare } from '@shared/mvp';
import { map } from 'rxjs';
import { Aide } from '../commun/aide';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { ensemble, type Lecture } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { PAR_PAGE, Pages, tranche } from '../commun/pages';
import { MOVEON_REPERTOIRE } from '../commun/source';
import { Suite } from '../commun/suite';
import { type CoursLibre, CoursLibres } from '../correspondance/libres';
import { avisCourt, avisRelecture } from '../correspondance/avis';
import { Cheminement } from '../correspondance/cheminement';
import { PaireCours } from '../correspondance/paire';
import { coursRecommandes, type Recommande } from '../correspondance/recommandes';
import { separerCorrespondances } from '../donnees/correspondances';
import { type CoursAffiche, poser, retirer } from '../grille/auChoix';
import { Compteur } from '../mouvement/compteur';
import { Fluide } from '../mouvement/fluide';
import { titreSection } from '../grille/disposition';
import { basculer } from '../grille/regles';
import { DossierService } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { MesChoix } from '../universite/mes-choix';

/** Pourquoi un cours de Poly n'est comparé à aucun cours, ou `null`. */
function pourquoiNonCompare(cours: CoursAffiche): string | null {
  if (cours.sansComparaison) return 'Cours d’orientation : non comparé';
  const raison = raisonNonCompare(cours);
  return raison && LIBELLES_NON_COMPARE[raison];
}

/** Les crédits d'un cours : une case « Choisir un autre cours » par cours manquant. */
const CREDITS_D_UN_COURS = 3;

/** Un cours de Poly dans la liste de gauche. */
interface Ligne {
  cours: CoursAffiche;
  /** L'avis du cours retenu, sinon le meilleur, d'« élevée » à « très faible » ; `null` si le cours n'est pas comparé ici. */
  avis: string | null;
  /** Vrai pour une équivalence élevée ou moyenne. */
  solide: boolean;
  /** Ce qu'on lit sans aucun cours proposé. */
  sans: string;
  /** Sous le sigle : le titre du cours, ou le cours d'accueil retenu pour un cours libre. */
  titre: string;
  retenu: boolean;
}

/**
 * Étape 4 : à gauche, les cours de Poly et leur avis, puis les cours d'accueil recommandés ; à droite, les
 * cours d'accueil proposés.
 */
@Component({
  selector: 'app-correspondance',
  imports: [Aide, Bulle, Cheminement, Compteur, CoursLibres, EtatLecture, Fluide, Icone, MesChoix, NgTemplateOutlet, Pages, PaireCours, RouterLink, Suite],
  templateUrl: './correspondance.html',
  styleUrl: './correspondance.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeCorrespondance {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);

  protected readonly cle = this.parcours.cleGrille;
  protected readonly idUniversite = this.parcours.universite;
  protected readonly enEcts = computed(() => PAYS_ECTS.has(this.dossier.universite()?.pays ?? ''));
  protected readonly nomUniversite = computed(() => this.dossier.universite()?.nom ?? this.idUniversite() ?? '');

  private readonly lectureDesCours = ensemble(this.dossier.lectureCorrespondances, this.dossier.lectureCoursHotes);
  /**
   * Les correspondances et les cours d'accueil : un seul squelette, une seule erreur. Une université sans cours n'a pas ces fichiers :
   * on attend de savoir si c'en est une avant de dire qu'ils manquent.
   */
  protected readonly lectureCours: Lecture<unknown> = Object.assign(
    computed(() => (this.dossier.couvertureLue() ? this.lectureDesCours() : null)),
    { recharger: () => this.lectureDesCours.recharger() },
  );
  /** L'université ouverte, si le site n'a aucun de ses cours : la page dit pourquoi, et comment en sortir. */
  protected readonly fermee = computed(() => {
    const id = this.idUniversite();
    if (!id || !this.dossier.sansCours(id)) return null;
    return { id, nom: this.nomUniversite(), raison: this.dossier.raisonNonLue(id) ?? 'Ses cours ne sont pas encore lus.', choisie: this.guide.rang(id) !== null };
  });

  /** Les deux listes de gauche, ou `null` tant que la grille ou les correspondances manquent. */
  protected readonly listes = computed(() => {
    const g = this.dossier.grille();
    const toutes = this.dossier.correspondances();
    if (!g || !toutes || this.dossier.lectureCoursHotes() === null || this.dossier.lectureOptions() === null) return null;
    const triees = [...toutes].sort(comparerPaires);
    const lignes = this.dossier.lignes();
    const mesCours = lignes.map(({ cours, retenu }): Ligne => {
      // L'avis du cours retenu ; sans lui, celui du meilleur (les paires sont triées : la première).
      const siennes = pourquoiNonCompare(cours) ? [] : triees.filter((p) => p.sigle === cours.sigle);
      const montree = (retenu && siennes.find((p) => p.coursHote === retenu.coursHote)) ?? siennes[0];
      return {
        cours,
        avis: montree ? avisCourt(montree) : null,
        solide: !!montree && placeDe(montree) === 'equivalente',
        sans: cours.libre ? '' : pourquoiNonCompare(cours) ? 'non comparé' : 'pas encore comparé',
        titre: cours.libre && retenu ? `${retenu.hote?.code ?? retenu.coursHote} ${retenu.hote?.titre ?? ''}`.trim() : cours.titre,
        retenu: !!retenu,
      };
    });
    const retenus = new Set(lignes.flatMap((l) => (l.retenu ? [l.retenu.coursHote] : [])));
    return { mesCours, recommandes: coursRecommandes(toutes, g, this.dossier.choix(), this.dossier.cases(), this.dossier.options(), retenus) };
  });

  /** Les recommandations, par pages ; celle qui est ouverte amène à la sienne. */
  protected readonly pageRecommandes = linkedSignal<{ universite: string | null; ouvert: string | null; lues: boolean }, number>({
    source: () => ({ universite: this.idUniversite(), ouvert: this.coursAdresse(), lues: this.listes() !== null }),
    computation: ({ universite, ouvert }, avant) => {
      const i = untracked(() => (this.listes()?.recommandes ?? []).findIndex((r) => r.cours.sigle === ouvert));
      return i >= 0 ? Math.floor(i / PAR_PAGE) : avant?.source.universite === universite ? avant.value : 0;
    },
  });
  protected readonly recommandesVisibles = computed(() => tranche(this.listes()?.recommandes ?? [], this.pageRecommandes()));
  /** Une quatrième université, regardée sans être choisie. */
  protected readonly essai = computed(() => !!this.idUniversite() && this.guide.rang(this.idUniversite()!) === null);

  /** Les crédits qui manquent ici pour partir, d'après les cours déjà retenus. */
  protected readonly manqueIci = computed(() => this.guide.manqueDe(this.idUniversite() ?? ''));
  /**
   * Les crédits qui manqueront même en choisissant un cours d'accueil pour chacun de ses cours, et une case par cours à
   * ajouter. `ici` : la grille en a assez, c'est cette université qui n'a rien pour certains.
   */
  protected readonly manque = computed(() => {
    const aVenir = (this.listes()?.mesCours ?? []).reduce((t, l) => t + (this.seChoisit(l) ? (l.cours.credits ?? 0) : 0), 0);
    const auPlan = CHARGE_ECHANGE.min - this.dossier.creditsEchange();
    const credits = Math.max(auPlan, this.manqueIci() - aVenir);
    return credits > 0 ? { credits, ici: auPlan <= 0, cases: Array.from({ length: Math.ceil(credits / CREDITS_D_UN_COURS) }, (_, i) => i + 1) } : null;
  });
  protected readonly charge = CHARGE_ECHANGE;
  protected readonly repertoire = MOVEON_REPERTOIRE;

  /**
   * Pour un cours libre : les cours d'ici, sans ceux qui valent déjà un cours de la grille ni ceux déjà retenus. Ceux qui
   * sont annoncés en anglais viennent d'abord, et dans un catalogue les cycles supérieurs après le bac ; ceux qui partagent le domaine d'un cours de la grille, en dernier.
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
    const catalogue = !!this.dossier.offre()?.catalogue;
    const rang = ({ proche, offert, hote }: CoursLibre): number => {
      if (proche) return 3;
      if (catalogue && hote.niveau === 'cycles-superieurs') return 2;
      if (!offerts.size || offert?.anglais || offert?.francais) return 0;
      return offert || catalogue ? 1 : 2;
    };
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
    const mien = [...autres].find((p) => this.estRetenu(p));
    return {
      cours,
      // Le plus proche s'ouvre d'abord : si un autre est retenu, on le rappelle.
      rappel: mien ? { code: this.hote(mien.coursHote)?.code ?? mien.coursHote, avis: avisRelecture(mien).texte.toLowerCase() } : null,
      retenuLibre: cours.libre ? (this.dossier.lignes().find((x) => x.cours.sigle === cours.sigle)?.retenu?.hote ?? null) : null,
      note: reco ? this.noteDe(reco) : '',
      raison,
      premiere: premiere ?? null,
      groupes: [
        { titre: 'Autres équivalences possibles', paires: autres.filter((p) => equivalents.includes(p)), ouvert: true },
        {
          titre: 'Équivalences très faibles',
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
  private readonly titrePage = viewChild.required<ElementRef<HTMLElement>>('titrePage');
  private readonly titreMesCours = viewChild<ElementRef<HTMLElement>>('titreMesCours');
  private readonly titreDetail = viewChild<ElementRef<HTMLElement>>('titreDetail');
  private readonly blocManque = viewChild<ElementRef<HTMLElement>>('blocManque');
  private readonly injecteur = inject(Injector);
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

  /** Libère la place de cette université : on passe aux cours d'un autre choix, s'il y en a un. */
  protected retirerUniversite(id: string, nom: string): void {
    this.messages.dire(`${nom} retirée`, this.guide.retirer(id));
    // Le bouton cliqué disparaît : le focus va au titre de la page.
    this.titrePage().nativeElement.focus();
  }

  /** Sa fiche propose les plus proches qui ont des cours. */
  protected changer(id: string, nom: string): void {
    this.retirerUniversite(id, nom);
    void this.routeur.navigate(['/universite'], { queryParams: { fiche: id } });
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

  /** Les cours qui attendent un cours d'accueil et peuvent en recevoir un ici. */
  private readonly aChoisir = computed(() => (this.listes()?.mesCours ?? []).filter((l) => this.seChoisit(l)).map((l) => l.cours.sigle));

  /** Le prochain cours à choisir : après celui qui est ouvert, sinon le premier qui reste. */
  protected readonly suivant = computed((): string | null => {
    const ouvert = this.detail()?.cours.sigle;
    const ordre = (this.listes()?.mesCours ?? []).map((l) => l.cours.sigle);
    const restent = this.aChoisir().filter((s) => s !== ouvert);
    return restent.find((s) => ordre.indexOf(s) > ordre.indexOf(ouvert ?? '')) ?? restent[0] ?? null;
  });
  /** Les cours de la grille recommandés ici : le cheminement les montre. */
  protected readonly proposes = computed(() => new Set((this.listes()?.recommandes ?? []).filter((r) => !r.place).map((r) => r.cours.sigle)));

  private seChoisit(l: Ligne): boolean {
    return !l.retenu && (!!l.cours.libre || l.avis !== null);
  }

  /** Sous les 12 crédits : ouvre le prochain cours à choisir ou, s'il n'y en a plus, montre comment en ajouter. */
  protected async completer(): Promise<void> {
    const suivant = this.suivant();
    await this.routeur.navigate([], { queryParams: suivant ? { cours: suivant } : {} });
    if (suivant) return;
    afterNextRender(
      () => {
        const bloc = this.blocManque()?.nativeElement;
        bloc?.focus({ preventScroll: true });
        bloc?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      },
      { injector: this.injecteur },
    );
  }

  /** Le cours est retenu et on reste ici : la ligne se remplit, et le bouton du bas dit où mène la suite. */
  private direRetenu(sigle: string, id: string, avant: ReturnType<ParcoursService['photo']>): void {
    this.messages.dire(`${this.hote(id)?.code ?? id} retenu pour ${sigle}`, () => this.parcours.restaurer(avant));
  }

  /** Retient un cours d'accueil pour un cours libre, ou enlève celui qui l'est. */
  protected retenirLibre(sigle: string, id: string): void {
    const avant = this.parcours.photo();
    const actuel = this.parcours.retenus()[sigle];
    if (actuel === id) {
      this.parcours.retenir(sigle, null);
      this.messages.dire(`${this.hote(id)?.code ?? id} n’est plus retenu`, () => this.parcours.restaurer(avant));
    } else {
      this.parcours.retenir(sigle, id);
      this.direRetenu(sigle, id, avant);
    }
    // Le bouton cliqué disparaît avec sa ligne : le focus reste dans le détail.
    this.titreDetail()?.nativeElement.focus();
  }

  /** Retient le cours d'accueil (ou l'enlève) ; un cours recommandé entre d'abord dans l'échange, et dans sa case. */
  protected retenir(p: Correspondance): void {
    const g = this.dossier.grille();
    if (!g) return;
    const avant = this.parcours.photo();
    if (this.estRetenu(p)) {
      this.parcours.retenir(p.sigle, null);
      this.messages.dire(`${this.hote(p.coursHote)?.code ?? p.coursHote} n’est plus retenu`, () => this.parcours.restaurer(avant));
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
    this.direRetenu(p.sigle, p.coursHote, avant);
  }
}
