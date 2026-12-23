import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHARGE_ECHANGE, PROCHAINE_DEMARCHE, QUI_DECIDE } from '@shared/mvp';
import { EtatLecture } from '../commun/etat-lecture';
import { Icone } from '../commun/icone';
import { MessagesService } from '../commun/messages';
import { SourceLien } from '../commun/source';
import { Suite } from '../commun/suite';
import { avisRelecture, HORS_LISTE } from '../correspondance/paire';
import { ecartDeCharge } from '../grille/regles';
import { DossierService, nomPays } from '../parcours/dossier';
import { ParcoursService } from '../parcours/parcours';

/** Étape 5 : le plan d'échange, à garder ou à imprimer. */
@Component({
  selector: 'app-bilan',
  imports: [RouterLink, EtatLecture, Icone, SourceLien, Suite],
  templateUrl: './bilan.html',
  styleUrl: './bilan.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtapeBilan {
  private readonly parcours = inject(ParcoursService);
  private readonly fenetre = inject(DOCUMENT).defaultView;
  private readonly messages = inject(MessagesService);
  protected readonly dossier = inject(DossierService);

  protected readonly charge = CHARGE_ECHANGE;
  protected readonly demarche = PROCHAINE_DEMARCHE;
  protected readonly quiDecide = QUI_DECIDE;
  protected readonly horsListe = HORS_LISTE;
  protected readonly ecart = computed(() => ecartDeCharge(this.dossier.creditsEchange()));

  /** Ce qui manque avant de pouvoir faire un bilan, ou `null`. */
  protected readonly manque = computed(() => {
    if (!this.parcours.cleGrille()) return { phrase: 'Commence par ton profil : il donne ta grille.', vers: '/profil', libelle: 'Compléter mon profil' };
    if (!this.parcours.universite()) return { phrase: 'Il manque l’université où tu veux aller.', vers: '/universite', libelle: 'Choisir une université' };
    if (this.dossier.grille() && this.dossier.enEchange().length === 0)
      return { phrase: 'Coche au moins un cours « À faire en échange ».', vers: '/grille', libelle: 'Ouvrir ma grille' };
    return null;
  });

  protected readonly retenus = computed(() =>
    this.dossier.lignes().flatMap(({ cours, retenu }) => (retenu ? [{ cours, ...retenu, avis: avisRelecture(retenu.paire) }] : [])),
  );
  protected readonly sans = computed(() => this.dossier.lignes().filter((l) => !l.retenu));
  protected readonly creditsRetenus = computed(() => this.retenus().reduce((t, r) => t + (r.cours.credits ?? 0), 0));

  /** Cours d'accueil retenus pour plusieurs cours de Poly. */
  protected readonly doublons = computed(() => {
    const pour = new Map<string, string[]>();
    for (const r of this.retenus()) {
      const { coursHote } = r.paire;
      pour.set(coursHote, [...(pour.get(coursHote) ?? []), r.cours.sigle]);
    }
    const nom = (id: string) => this.retenus().find((r) => r.paire.coursHote === id)?.hote ?? null;
    return [...pour]
      .filter(([, sigles]) => sigles.length > 1)
      .map(([id, sigles]) => ({ id, code: nom(id)?.code === 'Sans code' ? nom(id)!.titre : (nom(id)?.code ?? id), sigles: sigles.join(' et ') }));
  });

  /** La fiche MoveOn : une seule source pour ses quatre faits. */
  protected readonly sourceMoveOn = computed(() => {
    const m = this.dossier.universite()?.moveOn;
    return (m?.places ?? m?.gpa ?? m?.tests ?? m?.candidats)?.source ?? null;
  });

  protected readonly nomPays = nomPays;

  /** Le plan en texte simple, à coller dans un courriel ou une demande. */
  private readonly texte = computed(() => {
    const u = this.dossier.universite();
    const d = this.dossier;
    return [
      `Plan d’échange : ${u ? `${u.nom}, ${nomPays(u.pays)}` : 'université non choisie'}`,
      `${d.programme()?.nom}, ${d.cohorte()?.id}, ${d.concentration()?.nom}`,
      '',
      ...this.retenus().map((r) => {
        const credits = r.cours.credits === null ? '' : ` (${r.cours.credits} cr.)`;
        const hote = `${r.hote?.code ?? r.paire.coursHote} ${r.hote?.titre ?? ''}`.trim();
        return `${r.cours.sigle} ${r.cours.titre}${credits} -> ${hote}${r.hote ? `\n  ${r.hote.lienDescription ?? r.hote.source.url}` : ''}`;
      }),
      ...this.sans().map((l) => `${l.cours.sigle} ${l.cours.titre} -> aucun cours retenu`),
      '',
      'Équivalences estimées par une IA, à faire valider par Polytechnique Montréal.',
    ].join('\n');
  });

  protected async copier(): Promise<void> {
    try {
      await this.fenetre!.navigator.clipboard.writeText(this.texte());
      this.messages.dire('Plan copié');
    } catch {
      this.messages.dire('La copie a échoué : ton navigateur la bloque');
    }
  }

  protected imprimer(): void {
    this.fenetre?.print();
  }
}
