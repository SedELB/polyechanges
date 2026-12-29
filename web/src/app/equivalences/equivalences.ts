import { afterNextRender, ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, Injector, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { type CoursPolyResume, type Equivalent, type FichierEquivalences, LIBELLES_NON_COMPARE, type NotionVue } from '@shared/mvp';
import { map } from 'rxjs';
import { Combo } from '../commun/combo';
import { EcranService } from '../commun/ecran';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { filtresAdresse } from '../commun/filtres-adresse';
import { donneesDe, lecture } from '../commun/lecture';
import { DUREE_MESSAGE, MessagesService } from '../commun/messages';
import { Pages, tranche } from '../commun/pages';
import { Suite } from '../commun/suite';
import { Bande, Ligne, Surete } from '../correspondance/notions';
import { AVIS, HORS_LISTE } from '../correspondance/avis';
import { DonneesService } from '../donnees/donnees';
import { Deplie } from '../mouvement/deplie';
import { Fluide } from '../mouvement/fluide';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { type Par, chercher, indexer } from './chercher';
import { precisions } from './classer';
import { Plusieurs } from './plusieurs';

/** Un équivalent et les notions du cours de Poly, trouvées ou à vérifier ; `null` si seuls les titres ont été comparés. */
type EquivalentVu = Equivalent & { notions: Pick<NotionVue, 'libelle' | 'trouvee'>[] | null };

/** Les équivalents d'une même université. */
interface GroupeUniversite {
  /** Change avec le cours ouvert : ce qui était déplié pour l'un ne le reste pas pour l'autre. */
  cle: string;
  id: string;
  nom: string;
  pays: string;
  cours: EquivalentVu[];
}

const matiereDe = (sigle: string): string => sigle.slice(0, 3);

/** Pour chaque cours de Poly, les cours équivalents de toutes les universités, sans avoir à en choisir une d'abord. */
@Component({
  selector: 'app-equivalences',
  imports: [Bande, Deplie, Fluide, Ligne, RouterLink, Combo, EtatLecture, Icone, Pages, Plusieurs, Suite, Surete],
  templateUrl: './equivalences.html',
  styleUrl: './equivalences.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Equivalences {
  private readonly donnees = inject(DonneesService);
  private readonly parcours = inject(ParcoursService);
  private readonly guide = inject(GuideService);
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly injecteur = inject(Injector);
  protected readonly dossier = inject(DossierService);

  protected readonly lectureCours = lecture(
    () => 'cours',
    () => this.donnees.equivalences(),
  );
  private readonly tous = computed(() => donneesDe(this.lectureCours()) ?? []);

  protected readonly recherche = signal('');
  /** Les notions et les cours d'accueil ne se téléchargent que si on va dans la barre de recherche. */
  protected readonly barreOuverte = signal(false);
  protected readonly lectureMots = lecture(
    () => (this.barreOuverte() ? 'mots' : null),
    () => this.donnees.recherche(),
  );
  private readonly index = computed(() => {
    const mots = donneesDe(this.lectureMots());
    return mots && indexer(mots);
  });
  protected readonly filtres = filtresAdresse();
  protected readonly maGrille = computed(() => this.filtres.lire('grille') === '1');
  protected readonly enFrancais = computed(() => this.filtres.lire('fr') === '1');
  /** Le pays de l'adresse, s'il est dans la liste. */
  protected readonly pays = computed(() => this.lesPays().find((p) => p.valeur === this.filtres.lire('pays'))?.valeur ?? null);

  /** Un filtre sur les équivalents eux-mêmes : les nombres de la liste le suivent. */
  protected readonly filtre = computed(() => this.pays() !== null || this.enFrancais());

  /** Les cours comparés qui passent les filtres : avec un équivalent d'abord, et les cours de grille avant ceux au choix. */
  private readonly gardes = computed(() => {
    const grille = this.maGrille() ? this.dossier.parSigle() : null;
    const filtre = this.filtre();
    return this.tous()
      .filter((c) => c.raison === null && (!grille || grille.has(c.sigle)))
      .filter((c) => !filtre || this.nombre(c) > 0)
      .sort(
        (a, b) =>
          Number(a.equivalents === 0) - Number(b.equivalents === 0) ||
          Number(a.origine === 'choix') - Number(b.origine === 'choix') ||
          (a.sigle < b.sigle ? -1 : 1),
      );
  });
  private readonly trouves = computed(() =>
    chercher(
      this.gardes(),
      this.recherche(),
      this.index(),
      (a) => (!this.pays() || this.universites().get(a.universite)?.pays === this.pays()) && (!this.enFrancais() || a.enFrancais),
    ),
  );
  private readonly parQuoi = computed(() => new Map(this.trouves().map((t) => [t.cours.sigle, t.par])));
  /** Les trois lettres du sigle : INF, MTH… Une seule matière se montre à la fois ; la recherche les traverse toutes. */
  protected readonly matieres = computed(() => [...new Set(this.gardes().map((c) => matiereDe(c.sigle)))].sort());
  private readonly matiereVoulue = linkedSignal(() => matiereDe(this.ouvert()?.sigle ?? this.coches().at(-1)?.sigle ?? ''));
  protected readonly matiere = computed(() => (this.matieres().includes(this.matiereVoulue()) ? this.matiereVoulue() : this.matieres().at(0)));
  protected readonly affiches = computed(() => (this.recherche().trim() ? this.trouves().map((t) => t.cours) : this.gardes().filter((c) => matiereDe(c.sigle) === this.matiere())));
  protected readonly charge = computed(() => this.tous().length > 0);
  protected readonly couverts = computed(() => this.tous().filter((c) => c.equivalents > 0).length);
  protected readonly lesPays = computed(() =>
    [...new Set(this.tous().flatMap((c) => Object.keys(c.pays)))].map((code) => ({ valeur: code, libelle: nomPays(code) })).sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')),
  );
  /** Les cours que le site ne compare pas, regroupés par raison. */
  protected readonly nonCompares = computed(() => {
    const parRaison = new Map<string, CoursPolyResume[]>();
    for (const c of this.tous()) {
      if (c.raison === null) continue;
      const libelle = c.raison === 'orientation' ? 'Cours d’orientation pas encore comparé' : LIBELLES_NON_COMPARE[c.raison].replace(/\s*:\s*non comparé$/, '');
      parRaison.set(libelle, [...(parRaison.get(libelle) ?? []), c]);
    }
    return [...parRaison].map(([libelle, cours]) => ({ libelle, cours }));
  });
  protected readonly totalNonCompares = computed(() => this.nonCompares().reduce((n, g) => n + g.cours.length, 0));

  /** Le cours ouvert est dans l'adresse (`?cours=`) : le bouton Retour du navigateur revient à la liste. */
  protected readonly coursAdresse = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('cours'))), {
    initialValue: null,
  });
  /** Les cours cochés, dans l'ordre (`?avec=A,B`) : l'adresse les garde, et se partage. */
  protected readonly coches = computed(() => {
    const parSigle = new Map(this.tous().map((c) => [c.sigle, c]));
    return [...new Set(this.filtres.lire('avec')?.split(',') ?? [])].flatMap((s) => {
      const c = parSigle.get(s);
      return c && c.raison === null ? [c] : [];
    });
  });
  protected readonly estCoche = computed(() => new Set(this.coches().map((c) => c.sigle)));
  /** Les cases ne se montrent que si on veut chercher plusieurs cours ensemble. */
  private readonly multiple = signal(false);
  protected readonly choixMultiple = computed(() => this.multiple() || this.coches().length > 0);
  /** Plusieurs cours cochés se cherchent ensemble, sauf si l'un d'eux est ouvert seul. */
  protected readonly ensemble = computed(() => this.coches().length > 1 && !this.coursAdresse());
  /** Sur téléphone, la liste reste là tant que « Voir où les faire » (`?voir=1`) n'est pas demandé. */
  protected readonly voir = computed(() => this.filtres.lire('voir') === '1' && this.coches().length > 0);
  protected readonly ouvert = computed(() => {
    if (this.ensemble()) return null;
    const demande = this.tous().find((c) => c.sigle === this.coursAdresse() && c.raison === null);
    return demande ?? this.coches().at(0) ?? this.gardes().at(0) ?? null;
  });
  protected readonly lectureDetail = lecture(
    () => this.ouvert()?.sigle ?? null,
    (sigle) => this.donnees.equivalencesDe(sigle),
  );
  private readonly universites = computed(() => new Map(this.dossier.universites().map((u) => [u.id, u])));
  protected readonly detail = computed(() => {
    const cours = this.ouvert();
    const fichier = donneesDe(this.lectureDetail());
    if (!cours || !fichier || fichier.sigle !== cours.sigle) return null;
    const garde = (e: Equivalent): boolean =>
      (!this.pays() || this.universites().get(e.universite)?.pays === this.pays()) && (!this.enFrancais() || (e.langues?.includes('fr') ?? false));
    const pistes = fichier.pistes.filter(garde).map((e) => {
      const u = this.universites().get(e.universite);
      return { ...e, nom: u?.nom ?? e.universite, pays: u?.pays ?? '' };
    });
    return { cours, groupes: this.grouper(fichier, fichier.equivalents.filter(garde)), pistes, total: fichier.equivalents.length };
  });

  /** Un autre cours ou un autre filtre ramène à la première page. */
  private readonly demande = computed(() => [this.ouvert()?.sigle, this.pays(), this.enFrancais()].join());
  protected readonly page = linkedSignal({ source: this.demande, computation: () => 0 });
  protected readonly visibles = computed(() => tranche(this.detail()?.groupes ?? [], this.page()));
  protected readonly pagePistes = linkedSignal({ source: this.demande, computation: () => 0 });
  protected readonly pistesVisibles = computed(() => tranche(this.detail()?.pistes ?? [], this.pagePistes()));

  /** Sur téléphone, les cours se tournent aussi par pages ; ailleurs, ils défilent dans leur cadre. */
  protected readonly telephone = inject(EcranService).telephone;
  protected readonly parPageListe = 8;
  private readonly demandeListe = computed(() => [this.matiere(), this.recherche(), this.maGrille(), this.pays(), this.enFrancais()].join());
  /** On arrive à la page du cours ouvert, et on y reste en revenant du détail. */
  protected readonly pageListe = linkedSignal({
    source: this.demandeListe,
    computation: () => untracked(() => Math.max(0, Math.floor(this.affiches().findIndex((c) => c.sigle === this.ouvert()?.sigle) / this.parPageListe))),
  });
  protected readonly listeVisible = computed(() => (this.telephone() ? tranche(this.affiches(), this.pageListe(), this.parPageListe) : this.affiches()));

  protected readonly avis = AVIS;
  protected readonly horsListe = HORS_LISTE;
  protected readonly nomPays = nomPays;
  protected readonly precisions = precisions;
  private readonly plusieurs = viewChild(Plusieurs);
  private readonly titreDetail = viewChild<ElementRef<HTMLElement>>('titreDetail');
  private dernier: string | null = null;

  constructor() {
    this.dossier.demanderUniversites();
    // Le cours ouvert par l'utilisateur reçoit le focus : il est lu, et visible sur téléphone.
    effect(() => {
      const sigle = this.coursAdresse();
      const titre = this.titreDetail();
      untracked(() => {
        if (!titre) return;
        if (sigle && sigle !== this.dernier) titre.nativeElement.focus();
        this.dernier = sigle;
      });
    });
  }

  /** Ce qui a fait trouver le cours, si ce n'est ni son sigle ni son titre. */
  protected trouvePar(sigle: string): string | null {
    const par: Par | null = (this.recherche().trim() && this.parQuoi().get(sigle)) || null;
    if (!par) return null;
    if (par.genre === 'notion') return `Notion : ${par.libelle}`;
    return `${par.code} ${par.titre}, ${this.universites().get(par.universite)?.nom ?? par.universite}`;
  }

  protected ouvrirMatiere(m: string): void {
    this.recherche.set('');
    this.matiereVoulue.set(m);
  }

  protected choisirPlusieurs(oui: boolean): void {
    this.multiple.set(oui);
    if (!oui && this.coches().length > 0) this.filtres.ecrire({ avec: null, voir: null });
  }

  /** Depuis la liste, la barre du bas revient : la réponse est peut-être loin au-dessus. */
  protected cocher(sigle: string, liste = false): void {
    const sans = this.coches().map((c) => c.sigle).filter((s) => s !== sigle);
    const avec = sans.length === this.coches().length ? [...sans, sigle] : sans;
    this.filtres.ecrire({ avec: avec.join(',') || null, cours: null, ...(liste && { voir: null }) });
  }

  /** Une étape de plus pour le bouton Retour : sur téléphone, il ramène à la liste. */
  protected async voirEnsemble(): Promise<void> {
    await this.routeur.navigate([], { queryParams: { voir: 1, cours: null }, queryParamsHandling: 'merge' });
    // Sur téléphone, le titre n'est visible qu'une fois la liste cachée.
    afterNextRender(() => this.plusieurs()?.montrer(), { injector: this.injecteur });
  }

  /** L'étape Correspondance ne montre que les cours de la grille qui ne sont pas faits ; sans grille, elle la demande. */
  private readonly dansLeParcours = (c: CoursPolyResume): boolean =>
    this.dossier.grille() ? this.dossier.parSigle().has(c.sigle) && !this.dossier.choix().dejaCompletes.includes(c.sigle) : c.origine === 'grille';

  protected readonly libelleCommencer = computed(() => (this.dossier.enEchange().length > 0 ? 'Ajouter à mon échange' : 'Commencer avec ces cours'));

  /** Les cours cochés deviennent « À faire en échange » dans la grille ; sans profil, il faut d'abord dire laquelle. */
  protected commencer(): void {
    const sigles = this.coches().map((c) => c.sigle);
    this.guide.prevus.set(sigles);
    if (this.parcours.cleGrille()) return void this.routeur.navigate(['/grille']);
    this.messages.dire(`Dis d’abord quelle grille tu suis : tes ${sigles.length} cours y seront cochés`, null, undefined, 2 * DUREE_MESSAGE);
    void this.routeur.navigate(['/profil']);
  }

  /** Le premier des cours cochés que l'étape Correspondance montre. */
  protected readonly versParcours = computed(() => this.coches().find(this.dansLeParcours) ?? this.coches()[0]);

  /** Les équivalents arrivent du meilleur au moins bon : l'université du meilleur vient en premier. */
  private grouper({ sigle, notions }: FichierEquivalences, cours: readonly Equivalent[]): GroupeUniversite[] {
    const groupes = new Map<string, GroupeUniversite>();
    for (const e of cours) {
      const u = this.universites().get(e.universite);
      const groupe = groupes.get(e.universite) ?? { cle: `${sigle}/${e.universite}`, id: e.universite, nom: u?.nom ?? e.universite, pays: u?.pays ?? '', cours: [] };
      groupe.cours.push({ ...e, notions: e.trouvees ? notions.map((libelle, i) => ({ libelle, trouvee: e.trouvees!.includes(i) })) : null });
      groupes.set(e.universite, groupe);
    }
    return [...groupes.values()];
  }

  /** Les équivalents d'un cours dans le pays choisi, ou donnés en français. */
  protected nombre(c: CoursPolyResume): number {
    const pays = this.pays();
    return Object.entries(c.pays).reduce((n, [code, compte]) => n + (!pays || code === pays ? compte[this.enFrancais() ? 1 : 0] : 0), 0);
  }

  protected sansFiltre(): void {
    this.filtres.ecrire({ pays: null, fr: null });
  }

  protected readonly universite = this.parcours.universite;
  protected choisie(id: string): boolean {
    return this.universite() === id;
  }

  protected readonly libelleSuite = computed(() => (this.dansLeParcours(this.versParcours()) ? 'Voir le détail' : 'Voir l’université'));

  protected libelleChoisir(g: { id: string }, c: CoursPolyResume): string {
    if (!this.choisie(g.id)) return 'Choisir';
    return this.dansLeParcours(c) ? 'Voir le détail' : 'Voir l’université';
  }

  /** Choisit l'université, puis ouvre ce cours dans l'étape Correspondance si elle le montre. */
  protected choisir(g: { id: string; nom: string }, c: CoursPolyResume): void {
    const deja = this.choisie(g.id);
    if (!deja) {
      if (this.guide.arreter(g.id)) return;
      this.messages.dire(`${g.nom} choisie`, this.guide.choisir(g.id));
    }
    if (this.dansLeParcours(c)) void this.routeur.navigate(['/correspondance'], { queryParams: { cours: c.sigle } });
    else if (deja) void this.routeur.navigate(['/universite'], { queryParams: { fiche: g.id } });
  }
}
