import type { Provenance } from '../../../../shared/types';

/*
 * Guide de l'échange, d'après les cinq pages « Programme d'échanges internationaux » du site étudiant de Poly.
 *
 * Chaque phrase affichée porte sa source : la page, la ligne du texte extrait (1-based) et un extrait exact de cette
 * ligne. guide.test.ts vérifie l'empreinte de la copie brute et retrouve chaque extrait à sa ligne quand les copies
 * locales sont là (data/raw/_recherche/etudiant-polymtl/, hors git, faites par data/raw/_recherche/lire-poly.mjs) ;
 * sans elles, ce recoupement est sauté et seules les règles de forme sont vérifiées.
 */

export const GUIDE_BASE_URL = 'https://etudiant.polymtl.ca/echanges-internationaux/';

/** Dossier des copies locales, relatif à la racine du dépôt. */
export const GUIDE_COPIES_DIR = 'data/raw/_recherche/etudiant-polymtl';

export type GuidePageKey = 'decouvrir' | 'financer' | 'preparer' | 'planifier' | 'revenir';

export interface GuideSourcePage {
  /** Fin de l'adresse, après GUIDE_BASE_URL ; c'est aussi le nom des copies (.html brut, .txt extrait). */
  slug: string;
  title: string;
  /** Moment de la copie (ISO). */
  retrievedAt: string;
  /** sha256 de la copie brute (.html). */
  sha256: string;
}

export const GUIDE_PAGES: Record<GuidePageKey, GuideSourcePage> = {
  decouvrir: {
    slug: '1-decouvrir-le-programme-dechanges-internationaux',
    title: '1. Découvrir le Programme d’échanges internationaux',
    retrievedAt: '2026-11-25T15:09:00Z',
    sha256: '47a33d8db26519e4628fe769bf735fd8156e73abcfc2e0406be56763f87ce8ae',
  },
  financer: {
    slug: '2-financer-son-echange',
    title: '2. Financer son échange',
    retrievedAt: '2026-11-25T15:09:00Z',
    sha256: 'ceede4ee7bdbd40a938cf2bda3b4a8237473aaf8060b35b65cd662ccb3acc351',
  },
  preparer: {
    slug: '3-preparer-la-demande-de-participation',
    title: '3. Préparer la demande de participation',
    retrievedAt: '2026-11-25T15:09:00Z',
    sha256: 'ba74370af26b1df30ddd4be531487feb7203cc2be2294f7ff1f4f103ef5d2f54',
  },
  planifier: {
    slug: '4-planifier-son-depart',
    title: '4. Planifier son départ',
    retrievedAt: '2026-11-25T15:09:00Z',
    sha256: '12b7d5a2f2eacf5515f9d1a65ca769d60470954021b1a3e404712d71e5567cea',
  },
  revenir: {
    slug: '5-revenir-dechange',
    title: '5. Revenir d’échange',
    retrievedAt: '2026-11-25T15:09:00Z',
    sha256: 'ee225d771786e342d500b542f087a9cd275b1de3c713e11df979f70544000ad6',
  },
};

export interface GuideFact {
  /** La phrase affichée, reformulée sans rien ajouter à l'extrait. */
  text: string;
  page: GuidePageKey;
  /** Ligne du texte extrait (.txt), 1-based. */
  line: number;
  /** Extrait exact, mot pour mot, de cette ligne. */
  quote: string;
  /** Extraits exacts d'autres lignes de la même page, quand la phrase en réunit plusieurs. */
  context?: { line: number; quote: string }[];
}

export interface GuideSection {
  id: string;
  title: string;
  facts: GuideFact[];
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'conditions',
    title: 'Pouvoir partir (baccalauréat)',
    facts: [
      {
        text: 'Avoir 12 crédits complétés au dépôt de la demande, et au moins 24 crédits de cours à Poly au départ.',
        page: 'decouvrir',
        line: 101,
        quote: 'Avoir complété un minimum de 24 crédits de cours à Polytechnique au moment du départ;',
        context: [{ line: 100, quote: 'Avoir complété 12 crédits au moment du dépôt du dossier de participation;' }],
      },
      {
        text: 'Première vague (janvier) : moyenne cumulative d’au moins 2,4 au dépôt et d’au moins 2,5 au départ.',
        page: 'decouvrir',
        line: 102,
        quote: 'Avoir une moyenne cumulative minimale de 2.4 au moment du dépôt du dossier;',
        context: [{ line: 103, quote: 'Avoir une moyenne cumulative minimale de 2.5 au moment du départ;' }],
      },
      {
        text: 'Deuxième vague (mai, départ à l’hiver) : moyenne cumulative d’au moins 2,5 dès le dépôt.',
        page: 'decouvrir',
        line: 110,
        quote: 'Avoir une moyenne cumulative minimale de 2.5 au moment du dépôt du dossier;',
      },
      {
        text: 'Ne pas avoir obtenu plus de 15 crédits en équivalence pendant le baccalauréat.',
        page: 'decouvrir',
        line: 104,
        quote: 'Ne pas avoir obtenu plus de 15 crédits en équivalence durant votre baccalauréat;',
      },
      {
        text: 'Pendant un échange d’un ou deux trimestres, les cours suivis à l’étranger remplacent des cours du cheminement : les études ne s’allongent pas.',
        page: 'decouvrir',
        line: 80,
        quote: 'En conséquence, la durée des études n\'est pas augmentée.',
      },
    ],
  },
  {
    id: 'calendrier',
    title: 'Le calendrier',
    facts: [
      {
        text: 'Départ à l’automne 2027 ou à l’hiver 2028 : dépôt de la demande du 4 au 18 janvier 2027.',
        page: 'preparer',
        line: 74,
        quote: 'période de dépôt du 4 au 18 janvier 2027.',
      },
      {
        text: 'Départ à l’hiver 2028 : dépôt de la demande du 30 avril au 17 mai 2027.',
        page: 'preparer',
        line: 75,
        quote: 'période de dépôt du 30 avril au 17 mai 2027.',
      },
      {
        text: 'Les places sont attribuées en février (1re période de dépôt) et en juin (2e période) ; les réponses arrivent par courriel.',
        page: 'preparer',
        line: 130,
        quote: 'L\'attribution des places se fait au mois de février (1ère période de dépôt) et au mois de juin (2eme période de dépôt)',
      },
      {
        text: 'Une formation prédépart obligatoire de trois heures a lieu en mars pour un départ à l’automne, et en septembre pour un départ à l’hiver.',
        page: 'planifier',
        line: 88,
        quote: 'La participation est obligatoire. L\'atelier dure trois heures.',
        context: [
          { line: 86, quote: 'Au mois de mars pour les départs au trimestre d\'automne' },
          { line: 87, quote: 'Au mois de septembre pour les départs au trimestre d\'hiver' },
        ],
      },
    ],
  },
  {
    id: 'dossier',
    title: 'Le dossier de demande',
    facts: [
      {
        text: 'La demande se remplit sur le portail MoveON, avec trois destinations classées par ordre de préférence.',
        page: 'preparer',
        line: 84,
        quote: 'sélectionner et mettre en ordre de préférence trois choix de destinations',
        context: [{ line: 83, quote: 'remplir le formulaire de demande de participation sur le portail MoveON' }],
      },
      {
        text: 'Moins de trois choix est possible, mais sans place pour l’un d’eux, aucune autre destination n’est proposée.',
        page: 'preparer',
        line: 85,
        quote: 'aucune autre destination ne vous sera proposée',
      },
      {
        text: 'Un contrat d’études est à faire pour chacun des choix de destination.',
        page: 'preparer',
        line: 106,
        quote: 'Vous devez compléter un contrat d’études pour chacun de vos choix de destination.',
      },
      {
        text: 'Pour le remplir, il faut chercher soi-même, dans les répertoires de cours des universités d’accueil, des cours qui correspondent à ceux qui restent à faire à Poly.',
        page: 'preparer',
        line: 108,
        quote: 'il vous faut chercher dans les répertoires de cours des universités d\'accueil',
      },
      {
        text: 'Il faut assez de cours pour un temps plein à Poly : de 12 à 15 crédits au baccalauréat.',
        page: 'preparer',
        line: 111,
        quote: 'entre 12 et 15 crédits au baccalauréat',
      },
      {
        text: 'Le contrat est vérifié par la personne responsable des échanges du département, seulement après la sélection.',
        page: 'preparer',
        line: 113,
        quote: 'seulement après le processus de sélection',
      },
      {
        text: 'Vérifier les dates de début et de fin de trimestre des trois destinations, examens finaux compris : aucun examen à distance n’est organisé.',
        page: 'preparer',
        line: 109,
        quote: 'il est impossible pour l\'équipe du programme d\'échanges internationaux d\'organiser des examens à distance',
      },
      {
        text: 'Joindre le relevé de notes le plus récent (la copie tirée du dossier étudiant est acceptée).',
        page: 'preparer',
        line: 87,
        quote: 'Vous devez inclure le relevé de notes le plus récent',
      },
      {
        text: 'Joindre une lettre de motivation et un CV dans la langue d’enseignement du premier choix.',
        page: 'preparer',
        line: 91,
        quote: 'Une lettre de motivation et un CV doivent être soumis dans la langue d’enseignement de votre 1er choix',
      },
      {
        text: 'Si l’université d’accueil enseigne dans une autre langue que le français, joindre une preuve du niveau de langue ; une attestation officielle vient en premier.',
        page: 'preparer',
        line: 96,
        quote: 'joignez à votre demande l’une ou l’autre des pièces suivantes (en ordre de préférence)',
      },
      {
        text: 'Lire et signer la deuxième page du Guide pour les contrats d’études.',
        page: 'preparer',
        line: 104,
        quote: 'Vous devez lire et signez la deuxième page du Guide pour les contrats d’études',
      },
      {
        text: 'Joindre une photo de type passeport.',
        page: 'preparer',
        line: 123,
        quote: 'Vous devez joidre une photo de type passeport.',
      },
      {
        text: 'Un budget est facultatif, mais fortement recommandé là où la vie coûte cher (par exemple la Suisse, l’Australie, Singapour, les pays scandinaves).',
        page: 'preparer',
        line: 126,
        quote: 'Ce document est facultatif, mais fortement recommandé',
      },
    ],
  },
  {
    id: 'selection',
    title: 'La sélection',
    facts: [
      { text: 'Moyenne cumulative : 30 %.', page: 'preparer', line: 136, quote: 'Moyenne cumulative (30%)' },
      {
        text: 'Motivation académique et professionnelle : 17,5 %.',
        page: 'preparer',
        line: 137,
        quote: 'Motivation académique et professionnelle (17,5%)',
      },
      { text: 'Motivation personnelle : 17,5 %.', page: 'preparer', line: 138, quote: 'Motivation personnelle (17,5%)' },
      { text: 'Capacité d’intégration : 17,5 %.', page: 'preparer', line: 139, quote: 'Capacité d’intégration (17,5%)' },
      {
        text: 'Préparation : 17,5 %, dont un choix de cours cohérent et son effet sur le cheminement à Poly.',
        page: 'preparer',
        line: 140,
        quote: 'choix de cours cohérent et impact anticipé sur le cheminement à Polytechnique',
      },
    ],
  },
  {
    id: 'argent',
    title: 'L’argent',
    facts: [
      {
        text: 'Les droits de scolarité se paient à Poly pendant l’échange ; ceux de l’université d’accueil sont exemptés.',
        page: 'financer',
        line: 137,
        quote: 'vous serez exemptés des droits de scolarité dans l’établissement d’accueil',
      },
      {
        text: 'Logement, subsistance, assurances et transport restent à prévoir et à payer.',
        page: 'financer',
        line: 137,
        quote: 'Vous devez prévoir et assumer les frais de logement, les dépenses de subsistance et d\'assurances ainsi que les frais de transport.',
      },
      {
        text: 'Tous les participants sélectionnés reçoivent la bourse de mobilité, si le financement du Ministère est renouvelé.',
        page: 'financer',
        line: 77,
        quote: 'dans la mesure où le financement du Ministère est renouvelé',
      },
      {
        text: 'Son montant pour un départ en 2027-2028 n’est pas encore publié.',
        page: 'financer',
        line: 81,
        quote: 'Montant à confirmer pour un départ en 2027-2028.',
      },
      {
        text: 'LOJIQ rembourse une partie du transport international : de 300 $ à 1 000 $ selon la région.',
        page: 'financer',
        line: 95,
        quote: 'entre 300$ et 1000$ selon les régions géographiques',
      },
      {
        text: 'Parmi les candidatures retenues, les deux meilleures moyennes reçoivent la bourse de la 78e Promotion (1 500 $).',
        page: 'financer',
        line: 102,
        quote: 'les deux étudiants ayant la moyenne académique la plus élevée recevront cette bourse',
        context: [{ line: 106, quote: '1 500$' }],
      },
      {
        text: 'Destinations citées comme abordables : la République tchèque, la Lituanie, le Mexique, la Malaisie et le Portugal, par exemple.',
        page: 'financer',
        line: 129,
        quote: 'en République tchèque, en Lituanie, au Mexique, en Malaisie ou au Portugal',
      },
    ],
  },
  {
    id: 'depart',
    title: 'Avant le départ',
    facts: [
      {
        text: 'Confirmer son inscription pour le ou les trimestres d’échange, sans choisir de cours à Poly.',
        page: 'planifier',
        line: 91,
        quote: 'Ne sélectionnez pas de cours',
      },
      {
        text: 'Au besoin, le contrat d’études se modifie après l’arrivée, dans les périodes prévues.',
        page: 'planifier',
        line: 92,
        quote: 'modifiez votre contrat d\'études à l\'intérieur des périodes prévues à cet effet',
      },
      {
        text: 'Passeport, visa ou permis d’études sont à demander soi-même, dès la lettre d’admission de l’université d’accueil.',
        page: 'planifier',
        line: 96,
        quote: 'Ces demandes doivent être entammées dès la réception de votre lettre d\'admission',
      },
      {
        text: 'Un mois avant le départ, déclarer son séjour sur ABEO.',
        page: 'planifier',
        line: 105,
        quote: 'Un mois avant votre départ, vous devez remplir ABEO',
      },
      {
        text: 'Souscrire une assurance voyage santé et frais médicaux d’urgence pour toute la durée du séjour.',
        page: 'planifier',
        line: 121,
        quote: 'Vous êtes responsable de souscrire à une assurance voyage santé et frais médicaux d’urgence',
      },
    ],
  },
  {
    id: 'retour',
    title: 'Au retour',
    facts: [
      {
        text: 'Demander à l’université d’accueil d’envoyer le relevé de notes à Poly, ou apporter l’original au Registrariat.',
        page: 'revenir',
        line: 72,
        quote: 'apportez l\'original de votre relevé de notes au registrariat dès votre retour',
      },
      {
        text: 'Le Registrariat traite ensuite les équivalences et les ajoute au dossier.',
        page: 'revenir',
        line: 74,
        quote: 'Les équivalences seront traitées par le registrariat',
      },
      {
        text: 'Un rapport de séjour est obligatoire ; un rapport soigné donne droit à un complément de bourse.',
        page: 'revenir',
        line: 76,
        quote: 'vous donne droit à un complément de bourse',
      },
    ],
  },
  {
    id: 'contact',
    title: 'Joindre l’équipe des échanges',
    facts: [
      { text: 'Courriel : etudiant.echange@polymtl.ca.', page: 'decouvrir', line: 62, quote: 'etudiant.echange@polymtl.ca' },
      { text: 'Téléphone : 514-340-4711, poste 2404.', page: 'decouvrir', line: 64, quote: '514-340-4711 poste 2404' },
      { text: 'Local C-240, pavillon principal.', page: 'decouvrir', line: 66, quote: 'C-240, Pavillon Principal' },
      {
        text: 'Sans rendez-vous du lundi au jeudi, de 10 h 30 à 11 h 30.',
        page: 'decouvrir',
        line: 68,
        quote: 'Sans rendez-vous : du lundi au jeudi, de 10h30 à 11h30.',
      },
    ],
  },
];

/** Provenance d'un fait, au format du reste du site (FactSource). */
export function guideProvenance(fact: GuideFact): Provenance {
  const source = GUIDE_PAGES[fact.page];
  return {
    url: GUIDE_BASE_URL + source.slug,
    retrievedAt: source.retrievedAt,
    sha256: source.sha256,
    locator: { page: 1, line: fact.line },
    quote: fact.quote,
    ...(fact.context && {
      context: fact.context.map((c) => ({ locator: { page: 1, line: c.line }, quote: c.quote })),
    }),
  };
}
