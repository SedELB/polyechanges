import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Universite } from '@shared/mvp';
import { map } from 'rxjs';
import { Combo, type OptionCombo } from '../commun/combo';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { programmesEnClair } from '../commun/texte';
import { Compteur } from '../mouvement/compteur';
import { DossierService, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';

/** Ses trois choix, et deux autres à mettre en face. */
export const MAX_COMPAREES = 5;
/** De quoi commencer. */
const SUGGEREES = 3;

/** Un texte MoveOn plus long que ceci est replié : une colonne étroite ne doit pas cacher les autres lignes. */
const LONG = 90;

/**
 * Comparer jusqu'à cinq universités, côte à côte : tes cours, les places, le GPA et les tests. Les universités sont
 * dans l'adresse (`?u=a,b,c`) : la page se partage et le bouton Retour du navigateur défait un ajout.
 */
@Component({
  selector: 'app-comparer',
  imports: [Compteur, RouterLink, Combo, EtatLecture, Icone, SourceLien],
  templateUrl: './comparer.html',
  styleUrl: './comparer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Comparer {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly dossier = inject(DossierService);
  protected readonly guide = inject(GuideService);
  protected readonly nomPays = nomPays;
  protected readonly max = MAX_COMPAREES;

  constructor() {
    this.dossier.demanderUniversites();
  }

  private readonly adresse = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('u') ?? '')), { initialValue: '' });
  protected readonly comparees = computed<Universite[]>(() => {
    const parId = new Map(this.dossier.universites().map((u) => [u.id, u]));
    return [...new Set(this.adresse().split(','))].flatMap((id) => parId.get(id) ?? []).slice(0, MAX_COMPAREES);
  });

  /** Les universités à ajouter, celles avec le plus d'équivalents d'abord ; se cherchent aussi par leur pays. */
  protected readonly autres = computed<OptionCombo[]>(() => {
    const deja = new Set(this.comparees().map((u) => u.id));
    const nombre = (u: Universite) => this.equivalents(u.id)?.length ?? -1;
    return this.dossier
      .universites()
      .filter((u) => !deja.has(u.id))
      .sort((a, b) => nombre(b) - nombre(a) || a.nom.localeCompare(b.nom, 'fr'))
      .map((u) => ({ valeur: u.id, libelle: u.nom, detail: nomPays(u.pays) }));
  });

  /** De quoi commencer : ses choix, puis les universités qui ont le plus d'équivalents. */
  protected readonly suggestions = computed(() => {
    const choix = this.guide.choix();
    const rang = (id: string): number => (choix.includes(id) ? choix.indexOf(id) : MAX_COMPAREES);
    return this.autres()
      .filter((o) => choix.includes(o.valeur) || (this.equivalents(o.valeur)?.length ?? 0) > 0)
      .sort((a, b) => rang(a.valeur) - rang(b.valeur))
      .slice(0, SUGGEREES);
  });
  /** Ses choix qui ne sont pas encore dans la comparaison. */
  protected readonly mesChoix = computed(() => {
    const deja = new Set(this.comparees().map((u) => u.id));
    return this.guide.choix().filter((id) => !deja.has(id));
  });
  protected ajouterMesChoix(): void {
    this.aller([...this.guide.choix(), ...this.comparees().map((u) => u.id).filter((id) => !this.guide.choix().includes(id))]);
  }
  protected comparerToutes(): void {
    this.aller(this.suggestions().map((o) => o.valeur));
  }

  /** Une ligne par fait de la fiche MoveOn. */
  protected readonly faits = computed(() => {
    const ligne = (titre: string, lire: (u: Universite) => string | undefined) => ({
      titre,
      valeurs: this.comparees().map((u) => {
        const texte = lire(u) ?? null;
        return { id: u.id, texte, long: (texte?.length ?? 0) > LONG };
      }),
    });
    return [
      ligne('Programmes de génie offerts (à titre indicatif)', ({ moveOn: { programmes } }) => programmes ? programmesEnClair(programmes.noms) : undefined),
      ligne('Nombre de places', (u) => u.moveOn.places?.texte),
      ligne('GPA minimum', (u) => u.moveOn.gpa?.texte),
      ligne('Tests préalables requis', (u) => u.moveOn.tests?.texte),
      ligne('Nombre de candidats', (u) => u.moveOn.candidats?.texte),
    ];
  });

  /** Les cours de l'étudiant qui ont un équivalent là-bas ; `null` si les cours de l'université ne sont pas lus. */
  protected equivalents(id: string): readonly string[] | null {
    return this.dossier.equivalentsParUniversite().get(id) ?? null;
  }

  /** Le plus grand nombre de bonnes équivalences parmi les universités comparées : la pleine longueur des mesures. */
  protected readonly leMieux = computed(() => Math.max(1, ...this.comparees().map((u) => this.equivalents(u.id)?.length ?? 0)));

  protected source(u: Universite) {
    const m = u.moveOn;
    return (m.programmes ?? m.places ?? m.gpa ?? m.tests ?? m.candidats)?.source ?? null;
  }

  protected choisie(id: string): boolean {
    return this.guide.rang(id) !== null || this.parcours.universite() === id;
  }

  protected ajouter(id: string | null): void {
    if (id) this.aller([...this.comparees().map((u) => u.id), id]);
  }

  protected retirer(id: string): void {
    this.aller(this.comparees().map((u) => u.id).filter((x) => x !== id));
  }

  protected choisir(u: Universite): void {
    if (this.guide.arreter(u.id)) return;
    this.messages.dire(`${u.nom} choisie`, this.guide.choisir(u.id));
  }

  private aller(ids: string[]): void {
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { u: ids.join(',') || null } });
  }
}
