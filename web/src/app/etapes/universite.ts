import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { type FicheMoveOn, jamaisAuContrat, type Universite } from '@shared/mvp';
import { map } from 'rxjs';
import { Combo, type OptionCombo } from '../commun/combo';
import { EtatLecture } from '../commun/etat-lecture';
import { filtresAdresse } from '../commun/filtres-adresse';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { Compteur } from '../mouvement/compteur';
import { Fluide } from '../mouvement/fluide';
import { MouvementService } from '../mouvement/mouvement';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService, RANGS } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { Globe } from '../universite/globe';

/** Ordre de la liste : les cours cochés « à faire en échange », tous les cours, ou le nom. */
const TRIS = ['voulus', 'equivalents', 'nom'] as const;
type Tri = (typeof TRIS)[number];

/** Universités affichées avant « Voir les autres ». */
const PREMIERES = 5;
const TEMPS_LIGNE = 1500;

/**
 * Étape 3 : choix de l'université. À gauche les filtres et la liste, au milieu le globe, à droite la fiche MoveOn. Elle
 * ne s'ouvre qu'avec assez de crédits à faire en échange : c'est d'eux que dépend ce qui est recommandé.
 */
@Component({
  selector: 'app-universite',
  imports: [RouterLink, Combo, Compteur, EtatLecture, Fluide, Icone, SourceLien, Suite, Globe],
  templateUrl: './universite.html',
  styleUrl: './universite.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeUniversite {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);

  private readonly mouvement = inject(MouvementService);
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly filtres = filtresAdresse();
  protected readonly premieres = PREMIERES;

  protected readonly blocage = this.dossier.avantUniversite;

  /** Vrai quand on vient chercher un deuxième ou un troisième choix (`?choix=2`) : la fiche du premier reste fermée. */
  protected readonly nouveau = computed(() => this.filtres.lire('choix') !== null && this.guide.place() && this.guide.choix().length > 0);
  protected readonly titre = computed(() => (this.nouveau() ? `Choisis ton ${RANGS[this.guide.choix().length]} choix` : 'Choisis ton université'));

  /** Le pays de l'adresse, s'il est dans la liste. */
  protected readonly pays = computed(() => this.optionsPays().find((p) => p.valeur === this.filtres.lire('pays'))?.valeur ?? null);
  protected readonly optionsPays = computed<OptionCombo[]>(() => {
    const nombres = new Map<string, number>();
    for (const u of this.dossier.universites()) nombres.set(u.pays, (nombres.get(u.pays) ?? 0) + 1);
    return [...nombres]
      .map(([code, n]) => ({ valeur: code, libelle: nomPays(code), detail: `${n} université${n > 1 ? 's' : ''}` }))
      .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
  });
  /** Tes cours pas encore faits qui ont une bonne équivalence quelque part : ceux de l'échange d'abord. */
  protected readonly optionsCours = computed<OptionCombo[]>(() => {
    const { dejaCompletes, aFaireEnEchange } = this.dossier.choix();
    const enEchange = (sigle: string) => aFaireEnEchange.includes(sigle);
    const couverts = new Set([...this.dossier.equivalentsParUniversite().values()].flat());
    return (this.dossier.grille()?.cours ?? [])
      .filter((c) => couverts.has(c.sigle) && !dejaCompletes.includes(c.sigle) && !jamaisAuContrat(c))
      .map((c) => ({ valeur: c.sigle, libelle: `${c.sigle} ${c.titre}`, ...(enEchange(c.sigle) && { detail: 'en échange' }) }))
      .sort((a, b) => Number(enEchange(b.valeur)) - Number(enEchange(a.valeur)));
  });
  /** Le cours dont on veut un équivalent, s'il est dans la liste. */
  protected readonly coursVoulu = computed(() => this.optionsCours().find((c) => c.valeur === this.filtres.lire('equivalent'))?.valeur ?? null);
  protected readonly voulus = computed(() => this.dossier.aComparer().length);
  /** Sans choix : les cours que l'étudiant veut faire en échange, s'il en a coché ; sinon tous ses équivalents. */
  protected readonly tri = computed<Tri>(() => {
    const choisi = TRIS.find((t) => t === this.filtres.lire('tri') && (t !== 'voulus' || this.voulus() > 0));
    return choisi ?? (this.voulus() > 0 ? 'voulus' : 'equivalents');
  });
  /** Les universités qui répondent aux filtres, dans l'ordre demandé. */
  protected readonly liste = computed(() =>
    this.dossier
      .universites()
      .filter((u) => !this.pays() || u.pays === this.pays())
      .filter((u) => !this.coursVoulu() || this.dossier.equivalentsParUniversite().get(u.id)?.includes(this.coursVoulu()!))
      .sort((a, b) => (this.tri() === 'nom' ? 0 : this.plusDeCours(a, b)) || a.nom.localeCompare(b.nom, 'fr')),
  );
  /** Les premières de la liste ; toutes à la demande. L'université ouverte et la choisie restent visibles. */
  protected readonly complete = signal(false);
  protected readonly visibles = computed(() =>
    this.complete() ? this.liste() : this.liste().filter((u, i) => i < PREMIERES || u.id === this.fiche()?.id || this.choisie(u.id)),
  );
  /** Les cinq universités où le plus de cours ont un équivalent. */
  protected readonly meilleures = computed(() =>
    this.dossier
      .universites()
      .filter((u) => this.nombre(u.id) > 0)
      .sort((a, b) => this.plusDeCours(a, b) || a.nom.localeCompare(b.nom, 'fr'))
      .slice(0, 5),
  );
  /** Chaque cours à faire en échange, et s'il a une bonne équivalence dans l'université ouverte ; `null` si elle n'est pas lue. */
  protected readonly equivalents = computed(() => {
    const sigles = this.dossier.equivalentsParUniversite().get(this.fiche()?.id ?? '');
    if (!sigles) return null;
    const cours = this.dossier.aComparer().map(({ sigle }) => ({ sigle, trouve: sigles.includes(sigle) }));
    return { cours, trouves: cours.filter((c) => c.trouve).length };
  });

  /** La fiche ouverte est dans l'adresse (`?fiche=`) : le bouton Retour du navigateur la referme. */
  protected readonly ouverteAdresse = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('fiche'))), { initialValue: null });
  protected readonly fiche = computed(() => {
    const id = this.ouverteAdresse() ?? (this.nouveau() ? null : this.parcours.universite());
    return this.dossier.universites().find((u) => u.id === id) ?? null;
  });

  /** Une nouvelle fiche arrive, au lieu de changer de texte sur place. */
  protected readonly fiches = computed(() => [this.fiche()].filter((u) => u !== null));
  /** L'université sous le curseur dans la liste, montrée sur le globe. */
  protected readonly visee = signal<string | null>(null);

  protected readonly nomPays = nomPays;
  private readonly titreFiche = viewChild<ElementRef<HTMLElement>>('titreFiche');
  private derniere: string | null = null;

  constructor() {
    this.dossier.demanderUniversites();
    // Une fiche ouverte par l'utilisateur reçoit le focus : elle est lue, et visible sur téléphone.
    effect(() => {
      const id = this.ouverteAdresse();
      const titre = this.titreFiche();
      untracked(() => {
        if (id && titre && id !== this.derniere) titre.nativeElement.focus();
        this.derniere = titre ? id : this.derniere;
      });
    });
  }

  /** Cours qui ont un équivalent là-bas ; -1 quand les cours de l'université ne sont pas lus. */
  protected nombre(id: string): number {
    return this.dossier.equivalentsParUniversite().get(id)?.length ?? -1;
  }

  /** Parmi les cours cochés « à faire en échange », ceux qui ont un équivalent là-bas. */
  protected voulusTrouves(id: string): number {
    const sigles = this.dossier.equivalentsParUniversite().get(id) ?? [];
    return this.dossier.aComparer().filter((c) => sigles.includes(c.sigle)).length;
  }

  /** L'université qui a le plus de cours utiles d'abord : ceux que l'étudiant veut faire si c'est le tri, puis tous les autres. */
  private plusDeCours(a: Universite, b: Universite): number {
    const voulus = this.tri() === 'voulus' ? this.voulusTrouves(b.id) - this.voulusTrouves(a.id) : 0;
    return voulus || this.nombre(b.id) - this.nombre(a.id);
  }

  /** La source des faits de la fiche, quand c'est la même pour tous : elle n'est alors écrite qu'une fois. */
  protected readonly sourceCommune = computed(() => {
    const u = this.fiche();
    const sources = u ? this.faits(u.moveOn).flatMap((f) => (f.valeur ? [f.valeur.source] : [])) : [];
    const [premiere] = sources;
    return premiere && sources.every((s) => s.url === premiere.url && s.consulteLe.slice(0, 10) === premiere.consulteLe.slice(0, 10)) ? premiere : null;
  });

  /** Les quatre faits de la fiche, dans l'ordre du cahier. */
  protected faits(m: FicheMoveOn) {
    return [
      { titre: 'Nombre de places', valeur: m.places },
      { titre: 'GPA minimum', valeur: m.gpa },
      { titre: 'Tests préalables requis (exigences linguistiques)', valeur: m.tests },
      { titre: 'Nombre de candidats', valeur: m.candidats },
    ];
  }

  protected ouvrir(id: string): void {
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { fiche: id }, queryParamsHandling: 'merge' });
  }

  /** L'université choisie (si c'en est une autre), puis celle de la fiche : de quoi ouvrir la comparaison. */
  protected aComparer(id: string): string {
    const choisie = this.parcours.universite();
    return choisie && choisie !== id ? `${choisie},${id}` : id;
  }

  protected choisie(id: string): boolean {
    return this.parcours.universite() === id || this.guide.rang(id) !== null;
  }

  /** Choisir une université finit l'étape : ses cours s'ouvrent. */
  protected async choisir(id: string, nom: string): Promise<void> {
    const annuler = this.guide.choisir(id);
    const rang = this.guide.rang(id);
    await this.voirLaLigne();
    await this.routeur.navigate(['/correspondance']);
    this.messages.dire(rang ? `${nom} : ${rang} choix` : `${nom} : essai, hors de tes choix`, () => {
      annuler();
      void this.routeur.navigate(['/universite'], { queryParams: { fiche: id } });
    });
  }

  /** Le temps de voir la ligne de l'échange s'ouvrir sur le globe, s'il est à l'écran. */
  private async voirLaLigne(): Promise<void> {
    const globe = this.hote.nativeElement.querySelector('app-globe');
    if (this.mouvement.reduit() || !globe?.checkVisibility?.()) return;
    await new Promise((fini) => setTimeout(fini, TEMPS_LIGNE));
  }

  protected voirCours(id: string): void {
    this.parcours.choisirUniversite(id);
    void this.routeur.navigate(['/correspondance']);
  }

  protected retirer(id: string, nom: string): void {
    this.messages.dire(`${nom} retirée`, this.guide.retirer(id));
    // Le bouton cliqué disparaît : le focus reste dans la fiche.
    this.titreFiche()?.nativeElement.focus();
  }
}
