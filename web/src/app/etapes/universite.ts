import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { FicheMoveOn } from '@shared/mvp';
import { map } from 'rxjs';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { Globe } from '../universite/globe';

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

  protected readonly pays = signal<string | null>(null);
  protected readonly lesPays = computed(() =>
    [...new Set(this.dossier.universites().map((u) => u.pays))]
      .map((code) => ({ code, nom: nomPays(code) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
  );
  protected readonly tri = signal<'equivalents' | 'nom'>('equivalents');
  /** Les universités du pays choisi (toutes sans pays) : celles où le plus de cours ont un équivalent d'abord, ou par nom. */
  protected readonly liste = computed(() =>
    this.dossier
      .universites()
      .filter((u) => !this.pays() || u.pays === this.pays())
      .sort((a, b) => (this.tri() === 'nom' ? 0 : this.nombre(b.id) - this.nombre(a.id)) || a.nom.localeCompare(b.nom, 'fr')),
  );
  /** Les cinq universités où le plus de cours ont un équivalent. */
  protected readonly meilleures = computed(() =>
    this.dossier
      .universites()
      .filter((u) => this.nombre(u.id) > 0)
      .sort((a, b) => this.nombre(b.id) - this.nombre(a.id) || a.nom.localeCompare(b.nom, 'fr'))
      .slice(0, 5),
  );
  /** Les cours de l'étudiant qui ont un équivalent dans l'université ouverte ; `null` si ses cours ne sont pas lus. */
  protected readonly equivalents = computed(() => {
    const sigles = this.dossier.equivalentsParUniversite().get(this.fiche()?.id ?? '');
    if (!sigles) return null;
    const voulus = this.dossier.enEchange();
    return { sigles, voulus: voulus.length, voulusTrouves: voulus.filter((c) => sigles.includes(c.sigle)).length };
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
    void this.routeur.navigate([], { relativeTo: this.route, queryParams: { fiche: id } });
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
