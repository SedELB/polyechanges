import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, linkedSignal, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, type FicheMoveOn, jamaisAuContrat, type TexteSource, type Universite } from '@shared/mvp';
import { map } from 'rxjs';
import { Combo, type OptionCombo } from '../commun/combo';
import { EtatLecture } from '../commun/etat-lecture';
import { filtresAdresse } from '../commun/filtres-adresse';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { PAR_PAGE, Pages, tranche } from '../commun/pages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { programmesEnClair } from '../commun/texte';
import { Compteur } from '../mouvement/compteur';
import { Fluide } from '../mouvement/fluide';
import { Souple } from '../mouvement/souple';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService, RANGS } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { distanceKm, enKm } from '../universite/geo';
import { Globe } from '../universite/globe';
import { MesChoix } from '../universite/mes-choix';
import { AVANCE } from '../voyage/plan';

/** Le programme de Poly le plus proche du génie logiciel : la question le dit quand la liste le nomme. */
const VOISIN = 'Génie informatique';
const TITRE_PROGRAMMES = 'Programmes de génie offerts (à titre indicatif)';
/** Combien d'universités proposer à la place d'une qui n'a pas de cours. */
const PROCHES = 3;

/**
 * Étape 3 : choix de l'université. À gauche les filtres et la liste, au milieu le globe, à droite la fiche MoveOn. Elle
 * ne s'ouvre qu'avec assez de crédits à faire en échange : c'est d'eux que dépend ce qui est recommandé.
 */
@Component({
  selector: 'app-universite',
  imports: [RouterLink, Combo, Compteur, EtatLecture, Fluide, Icone, MesChoix, Pages, SourceLien, Souple, Suite, Globe],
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

  protected readonly filtres = filtresAdresse();

  protected readonly blocage = this.dossier.avantUniversite;

  /** Vrai quand on vient chercher un deuxième ou un troisième choix (`?choix=2`) : la fiche du premier reste fermée. */
  protected readonly nouveau = computed(() => this.filtres.lire('choix') !== null && this.guide.place() && this.guide.choix().length > 0);
  protected readonly prochain = computed(() => RANGS[this.guide.choix().length] ?? '');
  protected readonly titre = computed(() => (this.guide.place() ? `Choisis ton ${this.prochain()} choix` : 'Tes trois choix'));

  /** La suite mène aux cours du premier choix où il en manque ; quand tous en ont assez, au bilan. */
  private readonly aCompleter = computed(() => this.guide.choix().find((id) => this.guide.manqueDe(id) > 0) ?? null);
  protected readonly suite = computed(() => {
    const [id, ouverte] = [this.aCompleter(), this.parcours.universite()];
    if (this.guide.choix().length === 0) return { vers: ouverte ? '/correspondance' : null, libelle: 'Suivant : cours' };
    return id ? { vers: '/correspondance', libelle: `Suivant : cours du ${this.guide.rang(id)} choix` } : { vers: '/bilan', libelle: 'Suivant : bilan' };
  });
  protected partir(): void {
    const id = this.aCompleter();
    if (id) this.parcours.choisirUniversite(id);
  }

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
  /** Les universités qui répondent aux filtres : celles où le plus de tes cours ont un bon équivalent d'abord. */
  protected readonly liste = computed(() =>
    this.dossier
      .universites()
      .filter((u) => !this.pays() || u.pays === this.pays())
      .filter((u) => !this.coursVoulu() || this.dossier.equivalentsParUniversite().get(u.id)?.includes(this.coursVoulu()!))
      .sort((a, b) => this.plusDeCours(a, b) || a.nom.localeCompare(b.nom, 'fr')),
  );
  /** Un filtre ramène à la première page ; une université ouverte, d'ici ou du globe, amène à la sienne. */
  private readonly filtreListe = computed(() => [this.pays(), this.coursVoulu()].join());
  protected readonly page = linkedSignal<{ filtre: string; ouverte: string | null; lue: boolean }, number>({
    source: () => ({ filtre: this.filtreListe(), ouverte: this.ouverteAdresse(), lue: this.dossier.equivalentsParUniversite().size > 0 }),
    computation: ({ filtre, ouverte }, avant) => {
      const i = untracked(() => this.liste().findIndex((u) => u.id === ouverte));
      return i >= 0 ? Math.floor(i / PAR_PAGE) : avant?.source.filtre === filtre ? avant.value : 0;
    },
  });
  protected readonly visibles = computed(() => tranche(this.liste(), this.page()));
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
    const id = this.fiche()?.id ?? '';
    if (!this.dossier.equivalentsParUniversite().has(id)) return null;
    const cours = this.voulusIci(id);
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

  /** Le choix attend une réponse : Poly n'a pas nommé le programme de l'étudiant pour cette université. */
  protected readonly question = computed(() => {
    const u = this.fiche();
    const programme = this.dossier.programme()?.nom;
    if (!u || !programme || this.guide.aConfirmer() !== u.id) return null;
    const voisin = programme !== VOISIN && (u.moveOn.programmes?.noms.includes(VOISIN) ?? false);
    return { programme: minuscule(programme), voisin: voisin ? minuscule(VOISIN) : null };
  });
  /** Le choix dont elle prendra la place, quand les trois sont faits. */
  private ancienne: string | null = null;

  /** Les plus proches où l'étudiant peut faire ses 12 crédits, pour repartir d'une université sans cours. */
  protected readonly proches = computed(() => {
    const u = this.fiche();
    const ici = u?.coordonnees;
    if (!ici || !this.dossier.sansCours(u.id)) return [];
    return this.dossier
      .universites()
      .flatMap((v) => (v.coordonnees && !this.choisie(v.id) && this.dossier.creditsPossibles(v.id) >= this.charge.min ? [{ u: v, km: distanceKm(ici, v.coordonnees) }] : []))
      .sort((a, b) => a.km - b.km)
      .slice(0, PROCHES);
  });

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly enKm = enKm;
  protected readonly nomPays = nomPays;
  private readonly injecteur = inject(Injector);
  private readonly titreQuestion = viewChild<ElementRef<HTMLElement>>('titreQuestion');
  private readonly boutonsChoisir = viewChildren<ElementRef<HTMLElement>>('choix');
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
    // La question reçoit le focus en arrivant ; elle ne suit ni sur une autre fiche, ni sur un autre écran.
    effect(() => this.titreQuestion()?.nativeElement.focus());
    effect(() => {
      const id = this.fiche()?.id;
      untracked(() => {
        if (this.guide.aConfirmer() !== id) this.oublierQuestion();
      });
    });
    inject(DestroyRef).onDestroy(() => this.oublierQuestion());
  }

  private oublierQuestion(): void {
    this.guide.aConfirmer.set(null);
    this.ancienne = null;
  }

  /** Vrai si le choix attend une réponse : elle se donne sur place. */
  private demander(id: string, ancienne: string | null): boolean {
    if (this.guide.aConfirmer() === id || !this.dossier.programmeAbsent(id)) return false;
    this.ancienne = ancienne;
    this.guide.aConfirmer.set(id);
    return true;
  }

  protected choisirQuandMeme(id: string, nom: string): void {
    if (this.ancienne) this.remplacer(this.ancienne, id, nom);
    else this.choisir(id, nom);
    this.oublierQuestion();
  }

  /** Rien n'est choisi : le focus revient au bouton d'où l'on vient. */
  protected renoncer(): void {
    const i = this.ancienne ? this.guide.choix().indexOf(this.ancienne) : 0;
    this.oublierQuestion();
    afterNextRender(() => (this.boutonsChoisir()[i] ?? this.titreFiche())?.nativeElement.focus(), { injector: this.injecteur });
  }

  /** Cours qui ont un équivalent là-bas ; -1 quand les cours de l'université ne sont pas lus. */
  protected nombre(id: string): number {
    return this.dossier.equivalentsParUniversite().get(id)?.length ?? -1;
  }

  /** Chaque cours coché « à faire en échange », et s'il a un bon équivalent là-bas. */
  protected voulusIci(id: string): { sigle: string; trouve: boolean }[] {
    const sigles = this.dossier.equivalentsParUniversite().get(id) ?? [];
    return this.dossier.aComparer().map(({ sigle }) => ({ sigle, trouve: sigles.includes(sigle) }));
  }

  private voulusTrouves(id: string): number {
    return this.voulusIci(id).filter((c) => c.trouve).length;
  }

  protected phraseVoulus(id: string): string {
    const n = this.voulusTrouves(id);
    return n === 0 ? 'aucun équivalent' : `${n} équivalent${n > 1 ? 's' : ''} sur ${this.dossier.aComparer().length}`;
  }

  /** L'université qui a le plus de cours utiles d'abord : ceux que l'étudiant veut faire, puis tous les autres. */
  private plusDeCours(a: Universite, b: Universite): number {
    return this.voulusTrouves(b.id) - this.voulusTrouves(a.id) || this.nombre(b.id) - this.nombre(a.id);
  }

  /** La source des faits de la fiche, quand c'est la même pour tous : elle n'est alors écrite qu'une fois. */
  protected readonly sourceCommune = computed(() => {
    const u = this.fiche();
    const sources = u ? this.faits(u.moveOn).flatMap((f) => (f.valeur ? [f.valeur.source] : [])) : [];
    const [premiere] = sources;
    return premiere && sources.every((s) => s.url === premiere.url && s.consulteLe.slice(0, 10) === premiere.consulteLe.slice(0, 10)) ? premiere : null;
  });

  /** Les faits de la fiche : les programmes d'abord, puis l'ordre du cahier. `fort` : le mot du programme de l'étudiant, s'il est nommé. */
  protected faits(m: FicheMoveOn): { titre: string; valeur: TexteSource | null; fort?: string }[] {
    const p = m.programmes;
    const programme = this.dossier.programme()?.nom ?? '';
    return [
      {
        titre: TITRE_PROGRAMMES,
        valeur: p && { texte: programmesEnClair(p.noms), source: p.source },
        ...(p?.noms.includes(programme) && { fort: programme.replace(/^Génie /, '') }),
      },
      { titre: 'Nombre de places', valeur: m.places },
      { titre: 'GPA minimum', valeur: m.gpa },
      { titre: 'Tests préalables requis (exigences linguistiques)', valeur: m.tests },
      { titre: 'Nombre de candidats', valeur: m.candidats },
    ];
  }

  protected ouvrir(id: string): void {
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { fiche: id }, queryParamsHandling: 'merge' });
  }

  /** Tes choix, puis celle de la fiche : de quoi ouvrir la comparaison. */
  protected aComparer(id: string): string {
    return [...new Set([...this.guide.choix(), id])].join(',');
  }

  protected choisie(id: string): boolean {
    return this.parcours.universite() === id || this.guide.rang(id) !== null;
  }

  /** Le choix se fait ici, et on y reste : la ligne se trace, et « Suivant » mène aux cours quand on veut. */
  protected choisir(id: string, nom: string): void {
    if (this.demander(id, null)) return;
    const annuler = this.guide.choisir(id);
    const rang = this.guide.rang(id);
    // La fiche reste ouverte ; `?choix=2` a trouvé son université : la suite est ses cours, pas le bilan.
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { fiche: id, choix: null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.messages.dire(`${nom} : ${rang} choix`, annuler);
    // Le bouton cliqué disparaît : le focus reste dans la fiche.
    this.titreFiche()?.nativeElement.focus();
  }

  /** Une quatrième université : ses cours se regardent, sans rien changer à la demande. */
  protected essayer(id: string, nom: string): void {
    const avant = this.parcours.photo();
    this.parcours.choisirUniversite(id);
    void this.routeur.navigate(['/correspondance'], { info: AVANCE });
    this.messages.dire(`${nom} : à l’essai, hors de tes choix`, () => this.parcours.restaurer(avant));
  }

  protected remplacer(ancienne: string, id: string, nom: string): void {
    if (this.demander(id, ancienne)) return;
    const rang = this.guide.rang(ancienne);
    this.messages.dire(`${nom} : ${rang} choix`, this.guide.remplacer(ancienne, id));
    this.titreFiche()?.nativeElement.focus();
  }

  protected retirer(id: string, nom: string): void {
    this.messages.dire(`${nom} retirée`, this.guide.retirer(id));
    // Le bouton cliqué disparaît : le focus reste dans la fiche.
    this.titreFiche()?.nativeElement.focus();
  }
}

const minuscule = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
