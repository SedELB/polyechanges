/** Code de pays ISO 3166-1 alpha-2 en majuscules (« JP »), comme dans MoveOn. Hong Kong est noté CN dans les données. */
export type CountryCode = string;
/** Les quatre pays du premier périmètre, ceux dont les catalogues sont lus. */
export type CoveredCountryCode = 'CN' | 'JP' | 'KR' | 'TW';
export type HostTerm = 'fall' | 'spring';
export type PolyTerm = 'automne' | 'hiver';
export type Language = 'en' | 'other' | 'unknown';
export type Workload = 'conforme' | 'trop_legere' | 'trop_lourde' | 'inconnue';
export type ContentBand = 'tres' | 'partiel' | 'aucun';
export type Level = 'elevee' | 'moyenne' | 'faible';

/** Dates ISO AAAA-MM-JJ. */
export interface TermDates {
  start: string | null;
  end: string | null;
  examsEnd: string | null;
}

/** Où un fait a été lu : copie brute identifiée par son empreinte, position dans son texte extrait. */
export interface Provenance {
  url: string;
  retrievedAt: string;
  sha256: string;
  /** 1-based, dans le texte extrait (page = 1 pour une page HTML). */
  locator: { page: number; line: number };
  /** Extrait exact, mot pour mot. */
  quote: string;
  /** Un ou deux extraits exacts de la même copie, qui donnent l'année et/ou le mois d'une date éloignée de son extrait principal. */
  context?: { locator: { page: number; line: number }; quote: string }[];
  /** Posé par le rafraîchissement quand l'extrait est introuvable. */
  stale?: true;
}

export const UNIVERSITY_FACTS = [
  'name',
  'city',
  'coordinates',
  'website',
  'catalogUrl',
  'creditSystem',
  'contactHoursPerCredit',
  'terms.fall.start',
  'terms.fall.end',
  'terms.fall.examsEnd',
  'terms.spring.start',
  'terms.spring.end',
  'terms.spring.examsEnd',
  'restrictions',
  'exchangeContact',
  'catalogPublic',
  'exchange.places',
  'exchange.applications',
  'exchange.gpa',
  'exchange.languages',
  'exchange.programs',
  'exchange.languageRequirements',
  'exchange.housing',
  'exchange.fallTerm',
  'exchange.winterTerm',
  'exchange.comments',
] as const;
export type UniversityFact = (typeof UNIVERSITY_FACTS)[number];

export interface University {
  id: string;
  name: string;
  moveOnName: string;
  countryCode: CountryCode;
  city: string;
  /** null quand la source n'en publie pas (13 universités sur 136 dans MoveOn) ; lat et lng sont null ensemble. */
  lat: number | null;
  lng: number | null;
  website: string;
  catalogUrl: string | null;
  /** null = non publié. */
  creditSystem: 'ECTS' | 'local' | null;
  contactHoursPerCredit: number | null;
  terms: Record<HostTerm, TermDates | null>;
  restrictions: string | null;
  exchangeContact: string | null;
  /** `false` = catalogue non public (sourcé) ; `true` sans source = pas encore vérifié, la fiche ne l'affiche pas. */
  catalogPublic: boolean;
  /** Faits de l'entente publiés par le tableau de bord MoveOn de Poly ; absent = non publié. */
  exchange?: ExchangeFacts;
  provenance: Partial<Record<UniversityFact, Provenance>>;
}

/**
 * Faits de l'entente d'échange, en texte libre tel que publié dans MoveOn (« 5 places disponibles pour 2026-2027 ») :
 * rien n'est interprété ni converti. `null` = non publié.
 */
export interface ExchangeFacts {
  places: string | null;
  applications: string | null;
  gpa: string | null;
  languages: string | null;
  /** Programmes de génie offerts (à titre indicatif), séparés par « || » comme dans MoveOn. */
  programs: string | null;
  /** Champs de la fiche détaillée MoveOn (une copie par entente) ; absents = fiche pas encore lue. */
  languageRequirements?: string | null;
  housing?: string | null;
  /** Dates approximatives, en texte tel que publié. */
  fallTerm?: string | null;
  winterTerm?: string | null;
  comments?: string | null;
}

export const EXCHANGE_FACT_KEYS = ['places', 'applications', 'gpa', 'languages', 'programs'] as const satisfies readonly (keyof ExchangeFacts)[];

/**
 * Champs lus dans la fiche détaillée de chaque entente. « Contact » n'est pas repris : il nomme des personnes.
 */
export const DETAIL_FACT_KEYS = ['languageRequirements', 'housing', 'fallTerm', 'winterTerm', 'comments'] as const satisfies readonly (keyof ExchangeFacts)[];

export interface HostCourseInput {
  code: string;
  title: string;
  description: string;
  outline: string | null;
  credits: number | null;
  contactHours: number | null;
  language: Language;
  terms: HostTerm[];
  level: 'undergrad' | 'grad';
  sourceUrl: string;
  /** Saisie manuelle seulement : d'où vient la position du cours. */
  provenance?: Provenance;
  /**
   * Position choisie par le lecteur (fichiers enregistrés) : rang de la page dans celles de la source et ligne
   * (1-based) de la rangée qui a fait retenir le cours. `page` : page dans la copie (1 par défaut). Le collecteur la garde si cette ligne contient le code
   * ou est un morceau de la description.
   */
  placement?: { pageIndex: number; line: number; page?: number };
}

export interface PolyCourse {
  sigle: string;
  title: string;
  description: string;
  credits: number;
  triplet: [number, number, number];
  prerequisites: string;
  status: 'obligatoire' | 'optionnel';
  eligible: boolean;
  ineligibleReason: string | null;
  compared: boolean;
  /** Titres des sections du programme où le cours apparaît, dans l'ordre de la page. */
  groups: string[];
  sourceUrl: string;
  collectedAt: string;
  /** Position du sigle dans la copie brute de la page du programme. */
  sourceLocator: { sha256: string; page: number; line: number } | null;
}

export interface Notion {
  id: string;
  fr: string;
  en: string;
}
