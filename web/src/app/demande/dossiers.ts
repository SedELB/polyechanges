import { computed, inject, Injectable } from '@angular/core';
import { type FaitDemarche, type IdFichier, type IdPiece, type Piece, PIECES, prochainDepot, type Universite } from '@shared/mvp';
import { aujourdhui } from '../commun/jour';
import { CompteService } from '../compte/compte';
import { creditsRetenus, DossierService, nomPays } from '../parcours/dossier';
import { GuideService } from '../parcours/guide';
import { ParcoursService } from '../parcours/parcours';
import { PlansService } from '../parcours/plans';
import { type Contrat, erreurs, preparerContrat } from './contrat';
import { type CleFichier, cleFichier, estBon, estVerifie, type FichierJoint, FichiersService } from './fichiers';
import { empreinte } from './formulaire';
import { type Attendu, controler } from './verifier/controler';
import { langueCommune, preuveDemandee } from './verifier/langue';
import { type Controle, LIBELLES } from './verifier/lu';

/** Un fichier demandé, ce que le site y a vérifié, et s'il peut partir. */
export interface FichierDuDossier {
  id: IdFichier;
  cle: CleFichier;
  libelle: string;
  joint: FichierJoint | undefined;
  controles: Controle[];
  bon: boolean;
  verifie: boolean;
}

export interface PieceDuDossier {
  id: IdPiece;
  titre: string;
  resume: string;
  faits: FaitDemarche[];
  document?: Piece['document'];
  fichiers: FichierDuDossier[];
  /** Il manque des réponses au contrat. */
  aRemplir: boolean;
  prete: boolean;
  etat: string;
}

/** Tout ce que Poly demande pour un choix. */
export interface DossierDeChoix {
  /** L'université. */
  id: string;
  nom: string;
  /** Sa place dans la demande : 1, 2 ou 3. */
  numero: number;
  /** « 2e choix ». */
  choix: string;
  universite: Universite;
  contrat: Contrat;
  /** Le contrat tel qu'il s'imprimerait maintenant : un contrat signé avant un changement n'est plus le bon. */
  empreinte: string;
  credits: number;
  /** Les crédits qui manquent pour partir. */
  manque: number;
  /** Les cours à faire en échange qui n'ont pas encore de cours là-bas. */
  sansCours: string[];
  pieces: PieceDuDossier[];
  pretes: number;
  complet: boolean;
  /** Le choix à finir avant, « 1er choix » : ce dossier ne s'ouvre pas encore. */
  apres: string | null;
}

/**
 * Un dossier par choix, dans l'ordre : le suivant s'ouvre quand le précédent est complet. Tous sont jugés de la même façon,
 * ouverts ou non ; sinon, un contrat gardé pour le 1er choix redeviendrait à vérifier dès qu'on ouvre le 2e.
 */
@Injectable({ providedIn: 'root' })
export class DossiersService {
  private readonly parcours = inject(ParcoursService);
  private readonly dossier = inject(DossierService);
  private readonly guide = inject(GuideService);
  private readonly plans = inject(PlansService);
  private readonly fichiers = inject(FichiersService);
  private readonly compte = inject(CompteService);

  readonly jour = aujourdhui();
  readonly lecture = this.plans.lecture;
  /** La prochaine période de dépôt, ou `null` si elle est passée. */
  readonly depot = computed(() => prochainDepot(this.parcours.demande().trimestre, this.jour));

  /** `null` tant que les cours de chaque université ne sont pas lus. */
  readonly tous = computed((): DossierDeChoix[] | null => {
    const plans = this.plans.plans()?.filter((p) => p.rang !== null);
    if (!plans) return null;
    const demande = this.parcours.demande();
    const prets = plans.map((plan) => {
      const { universite, lignes } = plan;
      const contrat = preparerContrat({ universite, nomPays: nomPays(universite.pays), programme: this.dossier.programme()?.nom ?? '', lignes, demande, date: this.jour });
      return { ...plan, contrat, langues: contrat.lignes.map((l) => l.hote.langues) };
    });
    const commun = {
      jour: this.jour,
      releve: this.depot()?.releve ?? null,
      nom: demande.nom,
      prenom: demande.prenom,
      matricule: demande.matricule,
      premierChoix: prets[0]?.universite ?? null,
      langueCours: langueCommune(prets[0]?.langues ?? []),
    };
    let avant: string | null = null;
    return prets.map(({ id, rang, universite, lignes, contrat, langues }, i): DossierDeChoix => {
      const choix = `${rang} choix`;
      const credits = creditsRetenus(lignes);
      const manque = this.guide.manqueDe(id, credits);
      const attendu: Attendu = {
        ...commun,
        universite: contrat.universite,
        sigles: contrat.lignes.map((l) => l.hote.sigle),
        langue: universite.moveOn?.tests?.texte ?? null,
        empreinte: empreinte(contrat),
      };
      const pieces = this.pieces(id, i, contrat, preuveDemandee(langues, attendu.langue), attendu, manque > 0 || contrat.lignes.length === 0);
      const pretes = pieces.filter((p) => p.prete).length;
      const complet = pretes === pieces.length;
      const apres = complet || !this.guide.modifiable() ? null : avant;
      if (!complet) avant ??= choix;
      const sansCours = lignes.filter((l) => !l.retenu).map((l) => l.cours.sigle);
      return { id, nom: universite.nom, numero: i + 1, choix, universite, contrat, empreinte: attendu.empreinte, credits, manque, sansCours, pieces, pretes, complet, apres };
    });
  });

  /** Le premier dossier à finir. */
  readonly prochain = computed(() => this.tous()?.find((d) => !d.complet) ?? null);
  readonly complet = computed(() => !!this.tous()?.length && !this.prochain());
  /** Tout est prêt, et rien n'est encore déposé : le parcours est fini. */
  readonly fini = computed(() => this.complet() && this.guide.modifiable());

  /** À appeler par l'écran qui montre les dossiers : les cours de chaque choix se chargent. */
  demander(): void {
    this.plans.demander();
  }

  private pieces(universite: string, rang: number, contrat: Contrat, langue: boolean, attendu: Attendu, sansCredits: boolean): PieceDuDossier[] {
    const reste = erreurs(contrat);
    const projet = contrat.lignes.some((l) => /^projet intégrateur/i.test(l.poly.titre) && l.poly.credits === 6);
    return PIECES.filter((p) => (p.id === 'projet' ? projet : p.id !== 'langue' || langue)).map((p) => {
      const fichiers = p.fichiers.map((id): FichierDuDossier => {
        const cle = cleFichier(id, universite, this.compte.ouverte());
        const joint = this.fichiers.tous()[cle];
        const controles = joint?.lu ? controler(id, joint.lu, attendu, joint.empreinte) : [];
        return { id, cle, libelle: LIBELLES[id], joint, controles, bon: estBon(joint, controles), verifie: estVerifie(joint, controles) };
      });
      const aRemplir = p.id === 'contrat' ? Object.keys(reste).length > 0 : p.id === 'tableau' && 'nature' in reste;
      // Un contrat signé ne suffit pas s'il n'a pas les crédits que Poly demande.
      const prete = !aRemplir && !(p.id === 'contrat' && sansCredits) && fichiers.every((f) => f.bon);
      // Les autres pièces servent à tous les choix : elles ne s'ajoutent qu'une fois.
      const dejaLa = rang > 0 && fichiers.length > 0 && p.id !== 'contrat' && fichiers.every((f) => f.joint);
      return { ...p, resume: dejaLa ? 'Déjà dans ton 1er dossier' : p.resume, fichiers, aRemplir, prete, etat: etatDe(p.id, fichiers, prete, aRemplir) };
    });
  }
}

function etatDe(id: IdPiece, fichiers: readonly FichierDuDossier[], prete: boolean, aRemplir: boolean): string {
  if (prete) return fichiers.length === 0 ? 'Prêt' : fichiers.every((f) => f.verifie) ? 'Vérifié' : 'Gardé par toi';
  if (fichiers.some((f) => f.joint && !f.bon)) return 'À vérifier';
  if (aRemplir) return 'À compléter';
  return id === 'contrat' || id === 'guide' ? 'À signer' : 'À ajouter';
}
