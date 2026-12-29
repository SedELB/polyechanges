/** Un cours tel que l'université le publie, nettoyé : la même forme pour toutes les universités. */
/** `mixte` : deux langues dans le même texte, qu'on ne sait pas séparer. */
export type Langue = 'ko' | 'ja' | 'zh' | 'th' | 'en' | 'fr' | 'de' | 'es' | 'ca' | 'it' | 'nl' | 'sv' | 'no' | 'pt' | 'cs' | 'pl' | 'lt' | 'fi' | 'mixte';
export type Nature = 'description' | 'objectifs' | 'prealables' | 'methode' | 'evaluation' | 'manuels' | 'horaire' | 'competences' | 'notes';
export type Niveau = 'premier-cycle' | 'cycles-superieurs' | 'mixte';

/** D'où vient une donnée. `session` : la section dont le plan a été lu (« 2026-3 » = automne 2026). */
export interface Provenance {
  session: string | null;
  source: string;
  consulteLe: string;
}
export interface Texte extends Provenance {
  nature: Nature;
  langue: Langue;
  texte: string;
}
export interface Semaine extends Provenance {
  numero: number;
  texte: string;
}
export interface Evaluation extends Provenance {
  element: string;
  nature: NatureEvaluation;
  poids: number;
}
export interface Manuel extends Provenance {
  role: 'principal' | 'reference';
  titre: string;
  auteur: string | null;
  editeur: string | null;
  annee: string | null;
  isbn: string | null;
}
export type NatureEvaluation = 'presence' | 'examen-intra' | 'examen-final' | 'examen' | 'devoirs' | 'projet' | 'quiz' | 'presentation' | 'laboratoire' | 'autre';

/** Une session où le cours est donné : 1 = printemps, 2 = été, 3 = automne, 4 = hiver. */
export interface Offre {
  session: string;
  sections: number;
  /** `null` : l'université ne dit pas la langue. */
  sectionsEnAnglais: number | null;
}

export interface Cours {
  universite: string;
  /** Unique dans l'université : le code, et le titre quand un même code sert à plusieurs sujets. */
  cle: string;
  code: string;
  codeAncien: string | null;
  /** Le titre publié dans la langue du pays, s'il existe. */
  titreOriginal: string | null;
  titreEn: string | null;
  faculte: string | null;
  departement: string | null;
  departementOriginal: string | null;
  niveau: Niveau;
  type: string | null;
  credits: number | null;
  heuresCours: number | null;
  heuresLabo: number | null;
  offres: Offre[];
  /** Les langues d'enseignement publiées (« en », « fr »…), quand l'université les dit pour le cours et non par session. */
  langues?: string[] | null;
  /** L'université dit elle-même si un étudiant en échange peut le prendre ; absent quand elle ne le dit pas. */
  ouvertEchange?: boolean;
  source: string;
  consulteLe: string;
  textes: Texte[];
  semaines: Semaine[];
  evaluations: Evaluation[];
  manuels: Manuel[];
  /** Le plan est un fichier joint par le professeur (compté, pas téléchargé). */
  planEnFichier: boolean;
}
