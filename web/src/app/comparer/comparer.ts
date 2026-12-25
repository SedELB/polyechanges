import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { TexteSource, Universite } from '@shared/mvp';
import { map } from 'rxjs';
import { Combo, type OptionCombo } from '../commun/combo';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Compteur } from '../mouvement/compteur';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Autant de colonnes qu'un téléphone peut encore montrer. */
export const MAX_COMPAREES = 3;

/** Un texte MoveOn plus long que ceci est replié : une colonne étroite ne doit pas cacher les autres lignes. */
const LONG = 90;

/**
 * Comparer jusqu'à trois universités, côte à côte : tes cours, les places, le GPA et les tests. Les universités sont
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

  /** Une ligne par fait de la fiche MoveOn. */
  protected readonly faits = computed(() => {
    const ligne = (titre: string, lire: (u: Universite) => TexteSource | null) => ({
      titre,
      valeurs: this.comparees().map((u) => {
        const texte = lire(u)?.texte ?? null;
        return { id: u.id, texte, long: (texte?.length ?? 0) > LONG };
      }),
    });
    return [
      ligne('Nombre de places', (u) => u.moveOn.places),
      ligne('GPA minimum', (u) => u.moveOn.gpa),
      ligne('Tests préalables requis', (u) => u.moveOn.tests),
      ligne('Nombre de candidats', (u) => u.moveOn.candidats),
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
    return (m.places ?? m.gpa ?? m.tests ?? m.candidats)?.source ?? null;
  }

  protected choisie(id: string): boolean {
    return this.parcours.universite() === id;
  }

  protected ajouter(id: string | null): void {
    if (id) this.aller([...this.comparees().map((u) => u.id), id]);
  }

  protected retirer(id: string): void {
    this.aller(this.comparees().map((u) => u.id).filter((x) => x !== id));
  }

  protected choisir(u: Universite): void {
    const avant = this.parcours.photo();
    this.parcours.choisirUniversite(u.id);
    this.messages.dire(`${u.nom} choisie`, () => this.parcours.restaurer(avant));
  }

  private aller(ids: string[]): void {
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { u: ids.join(',') || null } });
  }
}
