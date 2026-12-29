/**
 * Contrat des données du MVP « Corée du Sud » : la forme des fichiers JSON statiques que le pipeline écrit dans
 * `web/public/data/` et que le site Angular charge. Types seulement (plus `SEUIL_PUBLICATION`).
 *
 * Règles du cahier reprises ici :
 * - aucune donnée inventée : une valeur inconnue vaut `null`, et l'interface affiche « Non disponible » ;
 * - chaque donnée garde sa source (`Source` : adresse et date de consultation) ;
 * - les textes MoveOn sont repris tels quels, sans interprétation ni conversion.
 */
import type { RaisonNonCompare } from './regles.js';

/** Date ISO 8601 : `AAAA-MM-JJ` ou date-heure complète (`2026-12-14T15:04:05.000Z`). */
export type DateIso = string;

/** D'où vient une donnée : l'adresse lue et la date de consultation. */
export interface Source {
  url: string;
  consulteLe: DateIso;
}

/** Un texte repris tel quel, avec sa source. */
export interface TexteSource {
  texte: string;
  source: Source;
}

// ---------------------------------------------------------------------------------------------------------------
// Profil : programmes, cohortes, concentrations
// ---------------------------------------------------------------------------------------------------------------

/** « actif » : le scénario est disponible ; « en-construction » : l'interface affiche « En construction ». */
export type StatutProgramme = 'actif' | 'en-construction';

/** Un programme de baccalauréat de Poly. Fichier : `programmes.json` (tableau). */
export interface Programme {
  /** Identifiant court, utilisé dans les noms de fichiers (ex. « LOG »). */
  code: string;
  /** Nom tel que publié par Poly (ex. « Génie logiciel »). */
  nom: string;
  statut: StatutProgramme;
  source: Source;
}

/** Une concentration publiée par Poly pour une cohorte. */
export interface Concentration {
  /** Identifiant utilisé dans les noms de fichiers (lettres, chiffres, « - »). */
  id: string;
  /** Nom tel que publié (ex. « Classique », « I.A. et science des données »). */
  nom: string;
}

/** Une année d'admission. Fichier : `cohortes/<programme>.json` (tableau). */
export interface Cohorte {
  /** Identifiant tel que publié, utilisé dans les noms de fichiers (ex. « A2026-H2027 »). */
  id: string;
  /** Libellé tel que publié. */
  libelle: string;
  concentrations: Concentration[];
  source: Source;
}

// ---------------------------------------------------------------------------------------------------------------
// Grille de cheminement
// ---------------------------------------------------------------------------------------------------------------

/** Trimestre d'une année du cheminement ; « ete » couvre le stage d'été. */
export type Trimestre = 'automne' | 'hiver' | 'ete';

/** Place d'un cours (ou d'une section) dans la grille officielle. */
export interface PositionGrille {
  /** Année du cheminement telle que la grille la donne (1 = première année). */
  annee: number;
  trimestre: Trimestre;
  /** Intitulé de la colonne tel qu'il figure dans le PDF, s'il y en a un (`null` sinon). */
  libelle: string | null;
}

/**
 * Une exigence (préalable ou corequis). Toutes les exigences d'une liste doivent être respectées (« et ») ;
 * une exigence `cours` l'est par n'importe lequel de ses sigles (« ou »).
 * Ex. « INF1015 et (MTH1006 ou MTH1007) » : `[{ type: 'cours', sigles: ['INF1015'] },
 * { type: 'cours', sigles: ['MTH1006', 'MTH1007'] }]`.
 */
export type Exigence =
  | { type: 'cours'; sigles: string[] }
  /** Préalable en crédits (« PRE : 55 crédits ») : total des crédits « Déjà complétés » requis. */
  | { type: 'credits'; credits: number };

/** Un cours de la grille. */
export interface CoursGrille {
  sigle: string;
  titre: string;
  /**
   * Crédits indiqués par la grille de cette cohorte ; `null` si elle n'en donne pas (ex. STG01-LOG « (4 mois) » dans
   * les grilles 2022-2024). Jamais repris d'une autre cohorte. L'interface affiche « Non disponible » et ne compte
   * pas ce cours dans les totaux.
   */
  credits: number | null;
  /** Répartition des heures telle que publiée (ex. « 3-1.5-4.5 »), `null` si non publiée. */
  heures: string | null;
  position: PositionGrille;
  /** Préalables (PRE). */
  prealables: Exigence[];
  /** Corequis (CO). */
  corequis: Exigence[];
  /** Document d'où viennent titre, crédits, heures, PRE et CO du cours. */
  source: Source;
  /** Présent quand la page du programme ne publie pas la description du cours : il n'est comparé que par son titre. */
  sansDescription?: true;
  /** Page officielle du cours, quand la page du programme en donne une. */
  lien?: string;
  /** Le titre au complet sur la page du programme, quand la grille l'abrège. */
  titreComplet?: string;
}

/** Sections que la grille laisse sans liste de cours pour l'instant (cahier : « vides pour l'instant »). */
export type TypeSectionVide = 'choix' | 'specialises' | 'orientations' | 'projet-integrateur';

/** Une section vide de la grille, avec le nombre de crédits que donne le PDF. */
export interface SectionVide {
  type: TypeSectionVide;
  /** Intitulé tel qu'il figure dans le PDF (ex. « 3 crédits au choix »). */
  libelle: string;
  /** Crédits indiqués par le PDF ; `null` s'il n'en donne pas. */
  credits: number | null;
  /** Place dans la grille, si le PDF la place dans un trimestre. */
  position: PositionGrille | null;
}

/** La grille d'une cohorte et d'une concentration. Fichier : `grilles/<programme>/<cohorte>/<concentration>.json`. */
export interface Grille {
  programme: string;
  cohorte: string;
  concentration: string;
  /** Le PDF officiel de la grille (adresse sur share.polymtl.ca et date de consultation). */
  pdf: Source;
  cours: CoursGrille[];
  sectionsVides: SectionVide[];
}

/** Une liste de cours publiée par la page du programme (ex. « Cours au choix (12 crédits) » de Multimédia). */
export interface ListeCours {
  id: string;
  /** Titre du groupe, tel que publié (ex. « Multimédia (27 crédits) »). */
  groupe: string;
  /** Intitulé de la liste dans son groupe ; `null` si la page n'en donne pas. */
  intitule: string | null;
  sigles: string[];
  /** Choix sans sigle de Poly, tels que publiés (ex. « Cours d'une autre université à faire approuver »). */
  autres: string[];
}

/** Un cours qu'on peut choisir pour remplir une section vide. */
export interface CoursOption {
  sigle: string;
  titre: string;
  credits: number | null;
  heures: string | null;
  prealables: Exigence[];
  corequis: Exigence[];
  /** Morceaux des préalables et corequis publiés que le pipeline n'a pas su lire, tels quels. */
  exigencesNonLues: string[];
  /** Page officielle du cours. */
  lien: string;
  /** `'comparee'`, ou la raison de ne pas comparer. `'orientation'` : cours d'une orientation, sans notions écrites. */
  comparaison: 'comparee' | RaisonNonCompare | 'orientation';
}

/** Ce qui remplit une section vide des grilles, reconnue par sa concentration, son type et son libellé. */
export interface ListesDeSection {
  concentration: string;
  type: TypeSectionVide;
  libelle: string;
  /** `ListeCours.id` ; vide si la page ne publie aucune liste pour cette section. */
  listes: string[];
}

/** Les cours au choix d'un programme. Fichier : `options/<programme>.json`. */
export interface FichierOptions {
  programme: string;
  /** Année des listes publiées ; les cohortes plus anciennes peuvent avoir une liste différente. */
  annee: string;
  source: Source;
  listes: ListeCours[];
  cours: CoursOption[];
  sections: ListesDeSection[];
}

// ---------------------------------------------------------------------------------------------------------------
// Universités partenaires
// ---------------------------------------------------------------------------------------------------------------

/** Les programmes de génie que Poly nomme pour une université (« Génie logiciel »…), dans son ordre. */
export interface ProgrammesOfferts {
  noms: string[];
  source: Source;
}

/** Les textes de la fiche MoveOn, tels quels ; `null` = non publié. */
export interface FicheMoveOn {
  /** « Programmes de génie offerts (à titre indicatif) » : une indication de Poly, pas un refus pour les autres programmes. */
  programmes: ProgrammesOfferts | null;
  /** Nombre de places (ex. « Aucune place restante pour 2026-2027 »). */
  places: TexteSource | null;
  /** GPA minimum. */
  gpa: TexteSource | null;
  /** Tests préalables requis (exigences linguistiques). */
  tests: TexteSource | null;
  /** Nombre de candidats (ex. « 13 candidatures (2025-2026) ; 4 candidatures (2026-2027) »). */
  candidats: TexteSource | null;
}

/** Une université partenaire. Fichier : `universites.json` (tableau, tous pays confondus). */
export interface Universite {
  /** Identifiant utilisé dans les noms de fichiers (ex. « kaist-kr »). */
  id: string;
  nom: string;
  /** Code de pays ISO 3166-1 alpha-2 (ex. « KR »). */
  pays: string;
  /** Position sur le globe ; `null` si la source n'en publie pas. */
  coordonnees: { lat: number; lng: number; source: Source } | null;
  moveOn: FicheMoveOn;
}

/** Comparaison d'un cours hôte : `'comparee'` ou la raison pour laquelle il ne l'est pas. */
export type ComparaisonCoursHote =
  | 'comparee'
  | 'description-absente'
  | 'description-coreen-seulement'
  | 'description-chinois-seulement'
  | 'description-francais-seulement'
  | 'description-autre-langue'
  | 'cycles-superieurs-fermes';

/** Un cours publié par une université partenaire. */
export interface CoursHote {
  /** Identifiant unique dans l'université (référencé par `Correspondance.coursHote`). */
  id: string;
  code: string;
  titre: string;
  /** Titre tel que publié, présent seulement quand `titre` est notre traduction (faite par une IA). */
  titreOriginal?: string;
  /** Titre anglais publié par l'université, présent seulement avec `titreOriginal` : c'est lui qu'on écrit au contrat d'études. */
  titreAnglais?: string;
  /** Crédits tels que publiés par l'université ; `null` si non publiés. */
  credits: number | null;
  /** Heures telles que publiées (texte), `null` si non publiées. */
  heures: string | null;
  /** Document d'où viennent les heures, présent seulement quand elles ne viennent pas de la lecture de `source`. */
  sourceHeures?: Source;
  /** Lien vers la description du cours ; `null` si aucune page ne la publie. */
  lienDescription: string | null;
  /**
   * Cycle du cours tel que l'université le publie ; `null` si elle ne le dit pas. Les cours de cycles supérieurs
   * ne sont pas proposés en correspondance quand l'université les ferme aux étudiants de bac (choix de
   * l'utilisateur, 14 déc. 2026).
   */
  niveau: 'premier-cycle' | 'cycles-superieurs' | null;
  /** Langues d'enseignement telles que publiées, présentes pour l'Europe (cours donnés en anglais ou en français). */
  langues?: ('en' | 'fr')[];
  /**
   * Le cours a-t-il été comparé aux cours des grilles ? `'comparee'`, sinon la raison (décisions du 14 et du
   * 15 déc. 2026) : `'description-absente'` (aucune page lue ne la publie : seul son titre a pu servir,
   * `Correspondance.titreSeul`), `'description-coreen-seulement'`, `'description-chinois-seulement'`,
   * `'description-francais-seulement'` et `'description-autre-langue'` (le modèle du critère ne lit que l'anglais, et
   * la description n'est pas encore traduite),
   * `'cycles-superieurs-fermes'` (cours de cycles supérieurs d'une université qui les ferme aux étudiants de bac).
   */
  comparaison: ComparaisonCoursHote;
  /**
   * `true` si la description publiée est celle du cours-cadre d'un cours à sujet variable (« 특강 », « Special
   * Topics », « Cours : sujet de la session »…) : à afficher « Description générale du cours : le sujet de cette
   * session peut différer ». Le cours reste comparé.
   */
  descriptionGenerale: boolean;
  /** La description publiée n'est pas en anglais : le calcul en a lu une traduction faite par une IA. */
  descriptionTraduite?: true;
  /** Document d'où vient le cours. */
  source: Source;
}

/** Les cours d'une université. Fichier : `cours-hotes/<universite>.json`. */
export interface FichierCoursHotes {
  universite: string;
  cours: CoursHote[];
  /** Présent si l'université publie aussi toute son offre : `cours-libres/<universite>.json`. */
  coursLibres?: true;
}

export type Saison = 'printemps' | 'automne';

/**
 * Un cours de n'importe quel département, pour un cours libre : ni description ni comparaison. S'il est aussi dans
 * `cours-hotes`, il y a le même `id`.
 */
export interface CoursOffert {
  /** Aussi son code. */
  id: string;
  /** Titre tel que publié. */
  titre: string;
  /** `null` : non publiés. */
  credits: number | null;
  /** Heures par semaine : cours, laboratoire ; deux zéros si elles ne sont pas publiées. */
  heures: [number, number];
  /** Saisons où il est offert, dans les sessions du fichier ; vide si l'université ne le dit pas. */
  saisons: Saison[];
  /** Annoncé en anglais. */
  anglais?: true;
  /** Annoncé en français. */
  francais?: true;
  /** Cours de cycles supérieurs que l'université ouvre aussi aux étudiants de bac. */
  superieur?: true;
  /** Cours de Poly au même sujet, d'après le titre seulement. */
  semblables?: string[];
  /** La page officielle qui le décrit, si la liste vient de plusieurs documents. */
  lien?: string;
}

/**
 * Les cours qu'un étudiant de bac en échange peut prendre, par département, ou tout le catalogue si l'université ne dit pas
 * lesquels (`catalogue`). Fichier : `cours-libres/<universite>.json`.
 */
export interface FichierCoursLibres {
  universite: string;
  source: Source;
  /**
   * L'ouverture aux étudiants en échange n'est pas confirmée : à afficher. `annees` : celles du catalogue, si le document les
   * dit ; `verifier` : la page officielle où le vérifier.
   */
  catalogue?: { annees?: string; verifier?: string };
  /** Vide pour un catalogue. « 2026-1 » : printemps 2026 ; « 2026-3 » : automne 2026 ; « 2026-2027 » : l'année, sans dire quand chaque cours se donne. */
  sessions: string[];
  departements: { nom: string; cours: CoursOffert[] }[];
}

// ---------------------------------------------------------------------------------------------------------------
// Correspondances (méthode M « notions couvertes », calculée à l'avance par le pipeline)
// ---------------------------------------------------------------------------------------------------------------

/**
 * À partir de ce % (inclus), une paire est publiée quel que soit l'avis de la relecture ; en dessous, elle ne l'est que
 * si la relecture lui trouve une équivalence, même faible, ou si c'est le cours le plus proche d'une université qui n'a
 * rien de mieux (`estPubliee`).
 */
export const SEUIL_PUBLICATION = 25;

/** Une notion d'un cours de Poly, tirée de sa description officielle. */
export interface NotionCours {
  id: string;
  libelle: string;
}

/** Une notion d'un cours de Poly, cherchée dans un cours d'accueil. */
export interface NotionVue extends NotionCours {
  /** `false` : à vérifier dans la description. Jamais « absente » : le calcul ne permet pas de le dire. */
  trouvee: boolean;
}

/** Crédits et heures d'un cours, tels que publiés. */
export interface ChargeCours {
  credits: number | null;
  heures: string | null;
}

/**
 * La ressemblance estimée entre un cours de Poly et un cours de l'université. Une estimation calculée, jamais
 * une équivalence officielle.
 */
export interface Correspondance {
  /** Sigle du cours de Poly. */
  sigle: string;
  /** `CoursHote.id` du cours de l'université. */
  coursHote: string;
  /** Notions couvertes ÷ notions du cours de Poly, en % (0 à 100, non arrondi). */
  pourcentage: number;
  notionsCouvertes: NotionCours[];
  notionsManquantes: NotionCours[];
  poly: ChargeCours;
  hote: ChargeCours;
  /**
   * Présent quand le cours d'accueil est au catalogue de l'université, mais pas dans les listes de cours donnés en 2026
   * que le site a lues : à afficher « vérifie qu'il se donne pendant ton échange ».
   */
  horsListe?: true;
  /**
   * L'université n'a aucun équivalent, même faible, pour ce cours de Poly : voici celui de ses cours dont la description
   * ressemble le plus à la sienne. Jugé non équivalent : à afficher « Équivalence très faible ».
   */
  plusProche?: true;
  /**
   * Une des deux descriptions n'est pas publiée : seuls les titres ont été comparés. Le % vaut 0 et les listes de
   * notions sont vides : à afficher « Description non disponible », sans %.
   */
  titreSeul?: true;
  /**
   * Chance, de 0 à 1, que des juges disent « moyenne » ou « élevée », selon le moteur d'appariement (`pipeline/appariement`).
   * Une estimation, jamais un avis de Poly : elle ne sert qu'à ranger les cours de même avis d'une même université. Absente
   * quand une description manque, et dans les fichiers écrits avant le moteur.
   */
  compatibilite?: number;
  /**
   * Remplace `compatibilite` pour ranger, quand les textes de deux cours de cette université ont été comparés directement
   * (`data/appariement/comparaisons.json`). Ni une probabilité, ni un avis.
   */
  ordre?: number;
  /**
   * Toutes les notions du cours de Poly, dans leur ordre, trouvées ou à vérifier selon le moteur et la phrase des juges : c'est
   * ce que le site montre. `notionsCouvertes` et `notionsManquantes` ne servent qu'au %, qui range les universités.
   */
  notions?: NotionVue[];
  /** Jugée équivalente, mais le calcul y voit peu de ressemblance ou le texte est trop court : à lire avant de choisir. */
  moinsSur?: true;
  /** Relecture des deux descriptions, sans voir le % ; `null` = non relue. */
  relecture: Relecture | null;
}

/** Avis d'une relecture : même échelle que la calibration du critère. */
export type JugementRelecture = 'elevee' | 'moyenne' | 'faible' | 'pas-equivalent';

/**
 * Relecture d'une paire par une intelligence artificielle qui a lu les deux descriptions sans voir le %. Ce n'est
 * jamais un avis de Poly. C'est elle qui décide de la place d'une paire à l'écran (`placeDe`), pas le %.
 */
export interface Relecture {
  jugement: JugementRelecture;
  /** Une phrase : les sujets communs ou manquants. */
  raison: string;
  relueLe: DateIso;
}

/**
 * Les correspondances calculées pour une université. Fichiers : `correspondances/<universite>.json` pour les cours de
 * grille, `correspondances-choix/<universite>.json` pour les cours au choix.
 */
export interface FichierCorrespondances {
  universite: string;
  /** Version du critère utilisée (ex. « v1 »). */
  critere: string;
  calculeLe: DateIso;
  correspondances: Correspondance[];
}

// ---------------------------------------------------------------------------------------------------------------
// Équivalences par cours de Poly, toutes universités confondues (tirées de la base SQL, `npm run base`)
// ---------------------------------------------------------------------------------------------------------------

/** Un cours de Poly et le nombre de ses équivalents. Fichier : `equivalences.json` (tableau). */
export interface CoursPolyResume {
  sigle: string;
  titre: string;
  credits: number | null;
  /** Dans une grille de cheminement, ou seulement dans une liste de cours au choix. */
  origine: 'grille' | 'choix';
  /** Pourquoi le cours n'est pas comparé ; `null` s'il l'est. */
  raison: RaisonNonCompare | 'orientation' | null;
  /** Cours d'accueil dont la relecture juge l'équivalence élevée ou moyenne. */
  equivalents: number;
  elevees: number;
  universites: number;
  /** Par code de pays où il y a un équivalent : combien, et combien sont donnés en français. */
  pays: Record<string, [tous: number, enFrancais: number]>;
}

/** Un cours d'accueil lié à un cours de Poly. */
export interface Equivalent {
  /** `Universite.id`. */
  universite: string;
  code: string;
  titre: string;
  credits: number | null;
  heures: string | null;
  niveau: CoursHote['niveau'];
  langues?: ('en' | 'fr')[];
  lien: string | null;
  avis: JugementRelecture;
  raison: string;
  /** Notions couvertes, en % arrondi. */
  pourcentage: number;
  horsListe?: true;
  /** `Correspondance.titreSeul`. */
  titreSeul?: true;
  /** Rang, dans `FichierEquivalences.notions`, des notions trouvées ; absent si rien n'a été cherché, et pour les pistes. */
  trouvees?: number[];
  /** `Correspondance.moinsSur`. */
  moinsSur?: true;
}

/** Les équivalents d'un cours de Poly, du meilleur au moins bon. Fichier : `equivalences/<sigle>.json`. */
export interface FichierEquivalences {
  sigle: string;
  /** Les notions du cours de Poly, dans leur ordre. */
  notions: string[];
  equivalents: Equivalent[];
  /**
   * Le cours le plus proche de chaque université sans équivalent, là où il a été lu : jugé faible, ou pas équivalent
   * (`Correspondance.plusProche`).
   */
  pistes: Equivalent[];
}

/**
 * De quoi trouver un cours de Poly par ce qu'il enseigne, ou par un de ses équivalents. Fichier : `recherche.json`, par sigle.
 * La page « Équivalences » ne le lit que si on cherche.
 */
export interface MotsDuCours {
  /** Titre anglais traduit par une IA : il sert à chercher, jamais à afficher. */
  titre: string;
  /** Chaque notion, et son nom anglais. */
  notions: [libelle: string, anglais: string][];
  /** Ses équivalents, du meilleur au moins bon ; 1 si le cours est donné en français. */
  accueil: [universite: string, code: string, titre: string, enFrancais: 0 | 1][];
}

/** Ce que le site sait des cours d'une université. Fichier : `couverture.json`, par identifiant d'université. */
export interface CouvertureUniversite {
  /** Nombre de cours de son catalogue comparés à ceux de Poly. */
  cours: number;
  /** Les cours de Poly qui y ont au moins un équivalent. */
  sigles: string[];
  /** Pourquoi aucun de ses cours n'est comparé. */
  raison?: string;
}

/** Ce que l'accueil dit des partenaires. Fichier : `apercu.json`. */
export interface Apercu {
  universites: number;
  pays: number;
  /** Universités dont au moins un cours est comparé à ceux de Poly. */
  comparees: number;
}
