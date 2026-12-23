import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { FicheMoveOn, Universite } from '@shared/mvp';
import { map } from 'rxjs';
import { EtatLecture } from '../commun/etat-lecture';
import { filtresAdresse } from '../commun/filtres-adresse';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { Globe } from '../universite/globe';

/** Ordre de la liste : les cours cochés « à faire en échange », tous les cours, ou le nom. */
const TRIS = ['voulus', 'equivalents', 'nom'] as const;
type Tri = (typeof TRIS)[number];

/** Universités affichées avant « Voir les autres ». */
const PREMIERES = 20;

/** Étape 3 : choix de l'université (globe, sélecteur de pays et liste à gauche, fiche MoveOn à droite). */
@Component({
  selector: 'app-universite',
  imports: [RouterLink, EtatLecture, Icone, SourceLien, Suite, Globe],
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

  protected readonly filtres = filtresAdresse();
  /** Le pays de l'adresse, s'il est dans la liste. */
  protected readonly pays = computed(() => this.lesPays().find((p) => p.code === this.filtres.lire('pays'))?.code ?? null);
  protected readonly lesPays = computed(() =>
    [...new Set(this.dossier.universites().map((u) => u.pays))]
      .map((code) => ({ code, nom: nomPays(code) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  );
  protected readonly voulus = computed(() => this.dossier.enEchange().length);
  /** Sans choix : les cours que l'étudiant veut faire en échange, s'il en a coché ; sinon tous ses équivalents. */
  protected readonly tri = computed<Tri>(() => {
    const choisi = TRIS.find((t) => t === this.filtres.lire('tri') && (t !== 'voulus' || this.voulus() > 0));
    return choisi ?? (this.voulus() > 0 ? 'voulus' : 'equivalents');
  });
  /** Les universités du pays choisi (toutes sans pays), dans l'ordre demandé. */
  protected readonly liste = computed(() =>
    this.dossier
      .universites()
      .filter((u) => !this.pays() || u.pays === this.pays())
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
  /** Les cours de l'étudiant qui ont un équivalent dans l'université ouverte ; `null` si ses cours ne sont pas lus. */
  protected readonly equivalents = computed(() => {
    const sigles = this.dossier.equivalentsParUniversite().get(this.fiche()?.id ?? '');
    if (!sigles) return null;
    return { sigles, voulusTrouves: this.voulusTrouves(this.fiche()!.id) };
  });

  /** La fiche ouverte est dans l'adresse (`?fiche=`) : le bouton Retour du navigateur la referme. */
  protected readonly ouverteAdresse = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('fiche'))), { initialValue: null });
  protected readonly fiche = computed(() => {
    const id = this.ouverteAdresse() ?? this.parcours.universite();
    return this.dossier.universites().find((u) => u.id === id) ?? null;
  });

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
    return this.dossier.enEchange().filter((c) => sigles.includes(c.sigle)).length;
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
    return this.parcours.universite() === id;
  }

  protected basculerChoix(id: string, nom: string): void {
    const avant = this.parcours.photo();
    const retire = this.choisie(id);
    this.parcours.choisirUniversite(retire ? null : id);
    this.messages.dire(retire ? `${nom} retirée` : `${nom} choisie`, () => this.parcours.restaurer(avant));
  }
}
