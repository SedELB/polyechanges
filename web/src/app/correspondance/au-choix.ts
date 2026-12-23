import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { comparerPaires, type Correspondance, type CoursHote, type CoursOption, placeDe } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { ensemble } from '../commun/lecture';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { creditsPoses, poser, retirer } from '../grille/auChoix';
import { nomTrimestre, titreSection } from '../grille/disposition';
import { Jauge } from '../grille/jauge';
import { phraseExigences } from '../grille/textes';
import { DossierService } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';
import { type Bloc, blocsFaisables, creditsDuBloc, type EtatFaisable, etatFaisable, nombreFaisables } from './faisables';
import { avisRelecture, HORS_LISTE } from './paire';

/** Un cours au choix et son équivalent à l'université. */
interface LigneFaisable {
  cours: CoursOption;
  exigences: string;
  etat: EtatFaisable;
  /** Le cours d'accueil retenu, sinon le meilleur qui n'est pas déjà retenu pour un autre cours. */
  paire: Correspondance;
  hote: CoursHote | null;
  retenu: boolean;
  /** Le cours de Poly pour lequel ce cours d'accueil est déjà retenu : il ne se retient pas deux fois tout seul. */
  prisPour: string | null;
  /** Les autres équivalents possibles à cette université. */
  autres: number;
}

/**
 * Remplir ses cases depuis l'université : les cours au choix qui y ont un équivalent, par case. « Ajouter » pose le cours
 * dans la grille, le met en échange et retient le cours d'accueil affiché.
 */
@Component({
  selector: 'app-au-choix',
  imports: [NgTemplateOutlet, RouterLink, EtatLecture, Icone, Jauge, SourceLien, Suite],
  templateUrl: './au-choix.html',
  styleUrl: './au-choix.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuChoix {
  private readonly parcours = inject(ParcoursService);
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);

  protected readonly cle = this.parcours.cleGrille;
  protected readonly idUniversite = this.parcours.universite;
  protected readonly nomUniversite = computed(() => this.dossier.universite()?.nom ?? this.idUniversite() ?? '');
  protected readonly lectures = ensemble(
    this.dossier.lectureGrille,
    this.dossier.lectureOptions,
    this.dossier.lectureCorrespondances,
    this.dossier.lectureCoursHotes,
  );

  /** Les équivalents de chaque cours de Poly, les meilleurs d'abord. */
  private readonly equivalents = computed(() => {
    const parSigle = new Map<string, Correspondance[]>();
    for (const p of [...(this.dossier.correspondances() ?? [])].sort(comparerPaires))
      if (placeDe(p) === 'equivalente') parSigle.set(p.sigle, [...(parSigle.get(p.sigle) ?? []), p]);
    return parSigle;
  });

  private readonly blocs = computed<Bloc[] | null>(() => {
    const options = this.dossier.options();
    const grille = this.dossier.grille();
    if (this.lectures() === null || !options || !grille || !this.dossier.correspondances()) return null;
    return blocsFaisables(this.dossier.cases(), options, grille, new Set(this.equivalents().keys()), this.dossier.choix());
  });

  protected readonly vue = computed(() => {
    const blocs = this.blocs();
    if (!blocs) return null;
    const vus = blocs.map((b) => ({ ...b, ...this.credits(b), lignes: this.lignes(b) }));
    const orientations = vus.filter((b) => b.orientation !== null);
    return {
      nombre: nombreFaisables(blocs),
      simples: vus.filter((b) => b.orientation === null),
      orientations: orientations.filter((b) => b.cours.length > 0 || orientations.length === 1),
      /** Les orientations qui n'ont rien ici, dites en une ligne. */
      vides: orientations.length > 1 ? orientations.filter((b) => b.cours.length === 0).map((b) => b.titre) : [],
      commencee: this.dossier.choix().orientation ?? null,
    };
  });

  /** Les cases à gauche. Sans orientation commencée, celles qui n'en acceptent qu'une se résument en une ligne. */
  protected readonly cases = computed(() => {
    const grille = this.dossier.grille();
    const { orientation } = this.dossier.choix();
    if (!grille) return null;
    const toutes = this.dossier.cases().filter((c) => c.section.type !== 'projet-integrateur');
    const montrees = toutes.filter((c) => (orientation ? c.orientations.length === 0 || c.orientations.some((o) => o.nom === orientation) : c.orientations.length !== 1));
    return {
      liste: montrees.map((c) => ({
        cle: c.cle,
        titre: titreSection(c.section),
        trimestre: nomTrimestre(c.section.position),
        credits: c.section.credits,
        poses: creditsPoses(grille, c.cle),
        sigles: grille.cours.filter((x) => x.case === c.cle).map((x) => x.sigle),
      })),
      orientationAChoisir: !orientation && toutes.some((c) => c.orientations.length === 1),
    };
  });

  /** L'orientation dépliée reste ouverte quand son dernier cours est retiré. */
  private readonly derniereOrientation = linkedSignal<string | null, string | null>({
    source: () => this.dossier.choix().orientation ?? null,
    computation: (orientation, avant) => orientation ?? avant?.value ?? null,
  });

  protected readonly nomTrimestre = nomTrimestre;
  protected readonly avis = avisRelecture;
  protected readonly horsListe = HORS_LISTE;

  constructor() {
    this.dossier.demanderOptions();
    this.dossier.demanderCorrespondancesAuChoix();
  }

  protected ouverte(b: Bloc, premiere: boolean): boolean {
    // Lue à chaque fois : un signal jamais lu pendant qu'une orientation est commencée ne la retiendrait pas.
    const derniere = this.derniereOrientation();
    return premiere || b.orientation === derniere;
  }

  protected ajouter(b: Bloc, l: LigneFaisable): void {
    if (l.etat.etat !== 'possible') return;
    const { laCase } = l.etat;
    const { sigle } = l.cours;
    const code = l.hote?.code ?? l.paire.coursHote;
    this.changer(
      () => {
        this.parcours.majChoix(poser(this.dossier.choix(), laCase, l.cours, b.orientation));
        if (!l.prisPour) this.parcours.retenir(sigle, l.paire.coursHote);
      },
      l.prisPour ? `${sigle} ajouté à l’échange` : `${sigle} ajouté à l’échange, ${code} retenu`,
    );
  }

  protected retirer(l: LigneFaisable): void {
    const { sigle } = l.cours;
    this.changer(() => {
      this.parcours.retenir(sigle, null);
      this.parcours.majChoix(retirer(this.dossier.choix(), [sigle], this.dossier.cases()));
    }, `${sigle} retiré`);
  }

  private changer(faire: () => void, texte: string): void {
    const avant = this.parcours.photo();
    faire();
    this.messages.dire(texte, () => this.parcours.restaurer(avant));
  }

  private credits(b: Bloc): { poses: number; credits: number | null } {
    const grille = this.dossier.grille();
    return grille ? creditsDuBloc(b, grille) : { poses: 0, credits: null };
  }

  /** Triés par leur meilleur équivalent, retenu ailleurs ou non : une ligne ne change pas de place après un clic. */
  private lignes(b: Bloc): LigneFaisable[] {
    const options = this.dossier.options();
    const grille = this.dossier.grille();
    if (!options || !grille) return [];
    const retenus = this.dossier.lignes().flatMap((l) => (l.retenu ? [l.retenu.paire] : []));
    return b.cours
      .map((cours) => ({ cours, paires: this.equivalents().get(cours.sigle) ?? [] }))
      .sort((x, y) => comparerPaires(x.paires[0], y.paires[0]))
      .map(({ cours, paires }) => {
        const pour = (p: Correspondance) => retenus.find((r) => r.coursHote === p.coursHote && r.sigle !== cours.sigle)?.sigle ?? null;
        const retenue = retenus.find((r) => r.sigle === cours.sigle);
        const paire = retenue ?? paires.find((p) => pour(p) === null) ?? paires[0];
        return {
          cours,
          exigences: phraseExigences(cours),
          etat: etatFaisable(cours, b, options, grille),
          paire,
          hote: this.dossier.coursHotes().get(paire.coursHote) ?? null,
          retenu: !!retenue,
          prisPour: retenue ? null : pour(paire),
          autres: paires.filter((p) => p !== paire).length,
        };
      });
  }
}
