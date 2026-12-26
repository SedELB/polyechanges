import type { DateIso, Source } from './contrat.js';

/**
 * La demande d'échange telle que Poly la décrit : pièces, périodes de dépôt et dates du contrat d'études. Chaque
 * `extrait` est copié mot pour mot ; `demarche.test.ts` le retrouve dans la copie de la page quand elle est là.
 */

/** La page de Poly qui décrit la demande ; le portail MoveON s'ouvre de là. */
export const PREPARER: Source = {
  url: 'https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation',
  consulteLe: '2026-11-25',
};
/** Le guide du Registrariat (ECP.02P). Sa deuxième page se signe et se joint à la demande. */
export const GUIDE_CONTRATS: Source = {
  url: 'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_guide.pdf?a=true&guest=true',
  consulteLe: '2026-12-23',
};
/** Le formulaire vierge ECP.02F, que le site remplit (`web/public/documents/`). */
export const FORMULAIRE_CONTRAT: Source = {
  url: 'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_formulaire.doc?a=true&guest=true',
  consulteLe: '2026-12-23',
};

/** Un fait de la démarche : ce que dit Poly, et où. */
export interface FaitDemarche {
  extrait: string;
  source: Source;
}

export type IdPiece = 'contrat' | 'tableau' | 'guide' | 'releve' | 'lettre' | 'langue' | 'photo' | 'projet';
/** Un fichier que l'étudiant ajoute lui-même. */
export type IdFichier = 'contrat' | 'guide' | 'releve' | 'cv' | 'lettre' | 'langue' | 'photo' | 'projet';

export interface Piece {
  id: IdPiece;
  titre: string;
  /** Ce qu'elle demande, en quelques mots. */
  resume: string;
  /** Les fichiers à ajouter pour qu'elle soit prête ; aucun quand le site la fait tout seul. */
  fichiers: readonly IdFichier[];
  faits: FaitDemarche[];
  /** Le document à remplir, s'il y en a un. */
  document?: { libelle: string; source: Source };
}

const preparer = (extrait: string): FaitDemarche => ({ extrait, source: PREPARER });
const guide = (extrait: string): FaitDemarche => ({ extrait, source: GUIDE_CONTRATS });

/** Les pièces de la demande, dans l'ordre où le site les montre. `projet` ne sert qu'à qui fait son projet intégrateur en échange. */
export const PIECES: readonly Piece[] = [
  {
    id: 'contrat',
    titre: 'Contrat d’études',
    resume: 'Tes cours là-bas, à signer',
    fichiers: ['contrat'],
    faits: [preparer('Vous devez compléter un contrat d’études pour chacun de vos choix de destination.')],
  },
  {
    id: 'tableau',
    titre: 'Tableau des descriptifs',
    resume: 'Rempli par le site, à vérifier',
    fichiers: [],
    faits: [
      guide('remet la proposition de contrat, les descriptifs de cours et les charges de travail associées au coordonnateur'),
      preparer('La liste des cours, leur description et la charge de travail associée sont normalement disponibles sur le site Internet des établissements.'),
    ],
  },
  {
    id: 'guide',
    titre: 'Page 2 du guide des contrats',
    resume: 'À lire et à signer',
    fichiers: ['guide'],
    faits: [preparer('Vous devez lire et signez la deuxième page du Guide pour les contrats d’études')],
    document: { libelle: 'Ouvrir le guide (PDF)', source: GUIDE_CONTRATS },
  },
  {
    id: 'releve',
    titre: 'Relevé de notes',
    resume: 'Le plus récent',
    fichiers: ['releve'],
    faits: [preparer('Vous devez inclure le relevé de notes le plus récent (la copie tirée du dossier étudiant est acceptée).')],
  },
  {
    id: 'lettre',
    titre: 'CV et lettre de motivation',
    resume: 'Dans la langue de ton 1er choix',
    fichiers: ['cv', 'lettre'],
    faits: [
      preparer('Une lettre de motivation et un CV doivent être soumis dans la langue d’enseignement de votre 1er choix d’établissement d’accueil.'),
      preparer('Si les documents sont rédigés dans une langue autre que le français ou l\'anglais, une traduction vers le français est nécessaire.'),
      preparer('Prenez soin d\'adresser votre lettre aux personnes responsables des échanges dans l\'établissement de votre 1er choix.'),
    ],
  },
  {
    id: 'langue',
    titre: 'Preuve de langue',
    resume: 'Attestation, relevé de cours ou lettre',
    fichiers: ['langue'],
    faits: [
      preparer('Si la langue d’enseignement de l’établissement d’accueil est autre que le français, joignez à votre demande l’une ou l’autre des pièces suivantes (en ordre de préférence) :'),
      preparer('Une attestation officielle de votre niveau de langue'),
      preparer('Un relevé de notes d’un cours de langue que vous avez suivi'),
      preparer('Une lettre expliquant en détail le plan qui vous permettra d’atteindre un niveau intermédiaire avant votre départ.'),
    ],
  },
  {
    id: 'photo',
    titre: 'Photo de type passeport',
    resume: 'Visage clairement visible',
    fichiers: ['photo'],
    faits: [preparer('taille de 1 ½ par 2 pouces environ, visage clairement visible.')],
  },
  {
    id: 'projet',
    titre: 'Formulaire de projet intégrateur',
    resume: 'Parce que tu le fais en échange',
    fichiers: ['projet'],
    faits: [
      guide('Tout cours « projet intégrateur » de 6 crédits prévu en quatrième année doit être supervisé par un professeur ingénieur de Polytechnique.'),
      preparer('doivent joindre le formulaire de projet intégrateur 4 au moment de déposer leur demande de participation.'),
    ],
    document: {
      libelle: 'Ouvrir le formulaire (PDF)',
      source: {
        url: 'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/programme-echanges-internationaux-web/documentLibrary/choix_de_cours/projet_integrateur_hors_qc.pdf?a=true&guest=true',
        consulteLe: '2026-11-25',
      },
    },
  },
];

export type IdTrimestre = 'automne-2027' | 'hiver-2028';

export interface TrimestreEchange {
  id: IdTrimestre;
  libelle: string;
  saison: 'automne' | 'hiver';
  /** Deux derniers chiffres de l'année, comme le formulaire les demande. */
  annee: string;
  /** Dernier jour pour remettre le contrat signé au Registrariat, puis pour le modifier. */
  contratAvant: DateIso;
  modifierAvant: DateIso;
}

/** Les trimestres d'échange dont Poly a publié la période de dépôt. */
export const TRIMESTRES: readonly TrimestreEchange[] = [
  { id: 'automne-2027', libelle: 'Automne 2027', saison: 'automne', annee: '27', contratAvant: '2027-05-31', modifierAvant: '2027-11-01' },
  { id: 'hiver-2028', libelle: 'Hiver 2028', saison: 'hiver', annee: '28', contratAvant: '2027-10-31', modifierAvant: '2028-03-01' },
];

export interface PeriodeDepot extends FaitDemarche {
  du: DateIso;
  au: DateIso;
  /** « du 4 au 18 janvier 2027 ». */
  libelle: string;
  trimestres: readonly IdTrimestre[];
  /** Le trimestre que le relevé de notes doit inclure. */
  releve: string;
  /** Quand Poly attribue les places. */
  places: string;
}

export const DEPOTS: readonly PeriodeDepot[] = [
  {
    ...preparer('Départ au trimestre d\'automne 2027 ou d\'hiver 2028: période de dépôt du 4 au 18 janvier 2027.'),
    du: '2027-01-04',
    au: '2027-01-18',
    libelle: 'du 4 au 18 janvier 2027',
    trimestres: ['automne-2027', 'hiver-2028'],
    releve: 'l’automne 2026',
    places: 'février 2027',
  },
  {
    ...preparer('Départ au trimestre d\'hiver 2028: période de dépôt du 30 avril au 17 mai 2027.'),
    du: '2027-04-30',
    au: '2027-05-17',
    libelle: 'du 30 avril au 17 mai 2027',
    trimestres: ['hiver-2028'],
    releve: 'l’hiver 2027',
    places: 'juin 2027',
  },
];

/** La prochaine période de dépôt pour un trimestre, en cours ou à venir ; `null` si elles sont toutes passées. */
export function prochainDepot(trimestre: IdTrimestre, jour: DateIso): PeriodeDepot | null {
  return DEPOTS.find((d) => d.trimestres.includes(trimestre) && d.au >= jour) ?? null;
}

/** La liste des coordonnateurs des échanges, par département. */
export const COORDONNATEURS: Source = {
  url: 'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/etudes-web/documentLibrary/Listes/Liste_coor_prog_echanges_resp_bac.pdf?guest=true',
  consulteLe: '2026-11-25',
};
export const COURRIEL_CONTRATS = 'contrat.echange@polymtl.ca';

/** Où et sous quelle forme les documents se remettent. */
export const REMISE = {
  scans: guide('des copies électroniques (scans) de ces documents signés pourront être envoyées à l’adresse courriel'),
  portail: preparer('Vous devrez remplir le formulaire de demande de participation sur le portail MoveON et joindre les pièces requises.'),
  complementaire: preparer('Vous pouvez inclure tout document complémentaire et pertinent à votre candidature.'),
} as const;

/** Ce qui suit le dépôt de la demande. */
export const APRES_DEPOT = {
  places: preparer('L\'attribution des places se fait au mois de février (1ère période de dépôt) et au mois de juin (2eme période de dépôt)'),
  approbation: preparer('La personne responsable des échanges dans votre département vérifiera et approuvera votre contrat d\'études, seulement après le processus de sélection'),
  registrariat: guide('transmet au Registrariat, avant les dates limites, le contrat dûment complété et signé'),
  modifications: guide('Toutes différences entre le contrat d’études en vigueur et la liste de cours effectivement suivis devront être corrigées par un nouveau contrat'),
} as const;

/** Les règles qui limitent ce qu'on écrit au contrat. */
export const REGLES_CONTRAT = {
  horsGenie: guide('Un maximum de 6 crédits de cours hors de la discipline du génie peut faire partie du contrat d\'études hors Québec (p.ex. cours de langue).'),
  orientation: guide('Ce cours sera alors codifié « ING500x » où le « ING » sera remplacé par le sigle du programme et le « x » sera remplacé par un chiffre représentant le nombre de crédits accordé'),
  ects: guide('L’ensemble des cours faits en Europe doit en conséquence totaliser 2 fois plus de crédits que l’ensemble des cours reconnus à Polytechnique Montréal, avec une tolérance de 15%.'),
} as const;
export const MAX_HORS_GENIE = 6;
/** ECTS pour un crédit de Poly, et l'écart toléré. */
export const ECTS_PAR_CREDIT = 2;
export const TOLERANCE_ECTS = 0.15;
/** Les pays dont les universités comptent en ECTS : ceux de l'Espace européen de l'enseignement supérieur où Poly a des partenaires. */
export const PAYS_ECTS: ReadonlySet<string> = new Set('AT BE CH CZ DE DK EE ES FI FR GR HR HU IE IS IT LT LU LV NL NO PL PT RO SE SI SK'.split(' '));
