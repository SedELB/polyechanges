import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, QUI_DECIDE, type Universite } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { annees } from '../commun/texte';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { avisRelecture, HORS_LISTE } from '../correspondance/avis';
import { ecartDeCharge } from '../grille/regles';
import { DossiersService } from '../demande/dossiers';
import { creditsRetenus, DossierService, type LigneBilan, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { PlansService } from '../parcours/plans';
import { MesChoix } from '../universite/mes-choix';

/** Les cours retenus d'un choix, avec l'avis de la relecture. */
const retenusDe = (lignes: readonly LigneBilan[]) =>
  lignes.flatMap(({ cours, retenu }) =>
    retenu ? [{ cours, ...retenu, titre: cours.libre ? 'Cours au choix' : cours.titre, avis: retenu.paire && avisRelecture(retenu.paire) }] : [],
  );
type Retenu = ReturnType<typeof retenusDe>[number];

/** Cours d'accueil retenus pour plusieurs cours de Poly. */
function doublonsDe(retenus: readonly Retenu[]): { id: string; code: string; sigles: string }[] {
  const pour = new Map<string, Retenu[]>();
  for (const r of retenus) pour.set(r.coursHote, [...(pour.get(r.coursHote) ?? []), r]);
  return [...pour]
    .filter(([, r]) => r.length > 1)
    .map(([id, r]) => {
      const { hote } = r[0];
      return { id, code: hote?.code === 'Sans code' ? hote.titre : (hote?.code ?? id), sigles: r.map((x) => x.cours.sigle).join(' et ') };
    });
}

/** La fiche MoveOn : une seule source pour ses quatre faits. */
const sourceMoveOn = ({ moveOn: m }: Universite) => (m.places ?? m.gpa ?? m.tests ?? m.candidats)?.source ?? null;

/** Étape 5 : le plan de chaque choix, à garder ou à imprimer. */
@Component({
  selector: 'app-bilan',
  imports: [RouterLink, EtatLecture, Icone, MesChoix, SourceLien, Suite],
  templateUrl: './bilan.html',
  styleUrl: './bilan.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeBilan {
  private readonly document = inject(DOCUMENT);
  private readonly fenetre = this.document.defaultView;
  private readonly messages = inject(MessagesService);
  private readonly routeur = inject(Router);
  private readonly guide = inject(GuideService);
  private readonly parcours = inject(ParcoursService);
  protected readonly dossier = inject(DossierService);
  protected readonly service = inject(PlansService);
  private readonly dossiers = inject(DossiersService);

  private part = false;

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly quiDecide = QUI_DECIDE;
  protected readonly horsListe = HORS_LISTE;

  /** Ce qui manque avant de pouvoir faire un bilan, ou `null`. */
  protected readonly manque = this.dossier.avantBilan;

  /** Un plan par choix ; l'université à l'essai, hors des choix, vient en dernier. */
  protected readonly plans = computed(() =>
    (this.service.plans() ?? []).map(({ id, rang, universite, lignes }) => {
      const retenus = retenusDe(lignes);
      const credits = creditsRetenus(lignes);
      return {
        id,
        rang,
        titre: rang ? `${rang} choix` : 'À l’essai',
        universite,
        lieu: nomPays(universite.pays),
        retenus,
        sans: lignes.filter((l) => !l.retenu),
        doublons: doublonsDe(retenus),
        credits,
        manque: rang ? this.guide.manqueDe(id, credits) : 0,
        ecart: ecartDeCharge(credits),
        sourceMoveOn: sourceMoveOn(universite),
      };
    }),
  );
  /** Le premier choix où il manque des crédits : le dossier l'attend. */
  protected readonly aCompleter = computed(() => this.plans().find((p) => p.manque > 0) ?? null);
  protected readonly nombreRetenus = computed(() => this.plans().reduce((t, p) => t + p.retenus.length, 0));

  /**
   * Les choix repliés : au départ, seul le premier est ouvert, ou celui à compléter. À l'impression, tous s'ouvrent (`bilan.css`).
   */
  protected readonly replies = linkedSignal<string, ReadonlySet<string>>({
    source: () => this.plans().map((p) => p.id).join(),
    computation: () => {
      const plans = untracked(this.plans);
      const ouvert = (plans.find((p) => p.manque > 0) ?? plans[0])?.id;
      return new Set(plans.map((p) => p.id).filter((id) => id !== ouvert));
    },
  });
  protected plier(id: string): void {
    this.replies.update((r) => (r.has(id) ? new Set([...r].filter((x) => x !== id)) : new Set([...r, id])));
  }

  constructor() {
    this.service.demander();
    // Un autre choix ouvert depuis le rappel du haut : sa section vient à l'écran.
    let avant = this.parcours.universite();
    effect(() => {
      const id = this.parcours.universite();
      if (id && id !== avant && !this.part) untracked(() => this.montrer(id));
      avant = id;
    });
  }

  /** Le dossier s'ouvre sur le premier choix à finir. */
  protected versDossier(): void {
    const d = this.dossiers.prochain();
    this.part = true;
    if (d) this.parcours.choisirUniversite(d.id);
  }

  protected montrer(id: string): void {
    this.replies.update((r) => new Set([...r].filter((x) => x !== id)));
    const section = this.document.getElementById(`choix-${id}`);
    section?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    section?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  /** Ouvre les cours d'un choix ; « Suivant » ramènera ici. */
  protected async ouvrir(id: string, cours?: string): Promise<void> {
    this.parcours.choisirUniversite(id);
    await this.routeur.navigate(['/correspondance'], { queryParams: cours ? { cours } : {} });
  }

  protected retirer(id: string, nom: string): void {
    const annuler = this.guide.retirer(id);
    this.messages.dire(`${nom} retirée`, annuler);
  }

  protected readonly annees = annees;

  /** Les plans en texte simple, à coller dans un courriel ou une demande. */
  private readonly texte = computed(() => {
    const d = this.dossier;
    return [
      'Plan d’échange',
      `${d.programme()?.nom}, ${annees(d.cohorte()?.id ?? '')}, ${d.concentration()?.nom}`,
      ...this.plans().flatMap((p) => [
        '',
        `${p.titre} : ${p.universite.nom}, ${p.lieu} (${p.credits} crédits de Poly)`,
        ...p.retenus.map((r) => {
          const credits = r.cours.credits === null ? '' : ` (${r.cours.credits} cr.)`;
          const hote = `${r.hote?.code ?? r.coursHote} ${r.hote?.titre ?? ''}`.trim();
          return `${r.cours.sigle} ${r.titre}${credits} -> ${hote}${r.hote ? `\n  ${r.hote.lienDescription ?? r.hote.source.url}` : ''}`;
        }),
        ...(p.retenus.length === 0 ? ['Aucun cours retenu'] : []),
      ]),
    ].join('\n');
  });

  protected async copier(): Promise<void> {
    const n = this.plans().length;
    try {
      await this.fenetre!.navigator.clipboard.writeText(this.texte());
      this.messages.dire(n > 1 ? `Plan copié, avec tes ${n} choix` : 'Plan copié');
    } catch {
      this.messages.dire('La copie a échoué : ton navigateur la bloque');
    }
  }

  protected imprimer(): void {
    this.fenetre?.print();
  }
}
