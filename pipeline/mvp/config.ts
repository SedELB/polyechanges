/**
 * Sources locales du MVP « Corée du Sud » et dossiers de sortie. Chemins relatifs à la racine du dépôt (les commandes
 * npm s'y placent). Une copie enregistrée est identifiée par son empreinte : si le fichier change, la date de
 * consultation inscrite ici ne vaut plus et le pipeline s'arrête.
 */

/** Une page enregistrée par l'utilisateur (polymtl.ca bloque les robots) : copie locale, adresse et date. */
export interface CopieEnregistree {
  fichier: string;
  url: string;
  /** Date de l'enregistrement (date de modification du fichier téléchargé). */
  consulteLe: string;
  sha256: string;
}

/** Page du baccalauréat en génie logiciel, enregistrée le 26 nov. 2026 (cours, descriptions, liens des grilles). */
export const PAGE_LOG: CopieEnregistree = {
  fichier: 'data/manual/poly/programme-LOG.html',
  // Adresse canonique déclarée par la page elle-même (<link rel="canonical">).
  url: 'https://www.polymtl.ca/programmes/programmes/bc-logiciel',
  consulteLe: '2026-11-26',
  sha256: '5a0055712ce67a1f079caa254062ecbd917f5ed4c1935cdd8acec143b9ed062f',
};

/** Page « Programmes d'études offerts », enregistrée le 26 nov. 2026 (voir data/preuves/programmes-poly.md). */
export const PAGE_PROGRAMMES: CopieEnregistree = {
  fichier: "data/manual/poly/Programmes d'études offerts _ Programmes d'études.html",
  url: 'https://www.polymtl.ca/programmes/programmes',
  consulteLe: '2026-11-26',
  sha256: '48b2426ec04c63a2d0ea7c47108cc79ff8b2b7b1fa8904871fc878a60140e47c',
};

/** Nombre de cohortes proposées (cahier : les 5 dernières). */
export const NOMBRE_COHORTES = 5;

/** Programme actif du MVP. */
export const PROGRAMME_ACTIF = 'LOG';

/** Copies brutes des grilles PDF (non versionnées) et leur registre (versionné). */
export const DOSSIER_GRILLES_PDF = 'data/raw/poly-grilles';
export const REGISTRE_GRILLES = 'data/mvp/grilles-LOG.json';

/** Transcriptions des grilles, une par cohorte et concentration : `<dossier>/<cohorte>/<concentration>.json`. */
export const DOSSIER_TRANSCRIPTIONS = 'data/mvp/transcriptions/LOG';

/** Rapport versionné du contrôle des grilles transcrites avec la page officielle des cours. */
export const CONTROLE_GRILLES = 'data/mvp/controle-grilles-LOG.md';

/** Notions des cours de Poly absents du critère v1, extraites des descriptions officielles. */
export const NOTIONS_AJOUTEES = 'data/mvp/notions-ajoutees.json';

/** Titres anglais des cours de Poly, traduits par une IA pour le moteur d'appariement seulement ; jamais affichés. */
export const TITRES_POLY_EN = 'data/mvp/titres-poly-en.json';

/** Dossier des fichiers servis par le site. */
export const DOSSIER_SORTIE = 'web/public/data';

/** Faits déjà sourcés sur les universités partenaires (MoveOn, Wikipédia). */
export const UNIVERSITES = 'data/universities.json';

/**
 * Les 136 partenaires de Poly, réduits aux champs du contrat et à leurs preuves (repris de la branche
 * `nuit/partenaires`, sans contact ni commentaire). Les 4 universités coréennes y sont aussi.
 */
export const PARTENAIRES = 'data/mvp/partenaires.json';

/** Les 4 universités coréennes du cahier : `npm run cours-hotes`, complétées par leurs catalogues. */
export const UNIVERSITES_COREE = ['kaist-kr', 'korea-kr', 'postech-kr', 'snu-kr'] as const;

/**
 * Universités d'Asie dont les listes de cours donnés en anglais (informatique, génie électrique, mathématiques) étaient
 * déjà lues par le premier site : reprises de la branche `nuit/partenaires` par `npm run cours-repris`.
 */
export const UNIVERSITES_REPRISES = [
  'cityu-hk', 'doshisha-jp', 'nagoya-jp', 'ncku-tw', 'ntu-tw', 'ntust-tw', 'nycu-tw', 'sciencetokyo-jp', 'sjtu-cn', 'tohoku-jp', 'tongji-cn',
] as const;

/**
 * Universités d'Asie lues pour la première fois le 22 déc. 2026 dans leurs catalogues officiels : `npm run lire-asie`.
 * HCMUT (Vietnam) n'y est pas : son site n'a pas répondu (preuve dans data/preuves/langue-asie.md).
 */
export const UNIVERSITES_LUES = [
  'nanyang-technological-university-sg',
  'singapore-university-of-technology-and-design-sg',
  'indian-institute-of-technology-delhi-iit-delhi-in',
  'indian-institute-of-technology-guwahati-iit-guwahati-in',
  'indian-institute-of-technology-bombay-iit-bombay-in',
  'universiti-malaya-um-my',
  'universiti-teknologi-malaysia-utm-my',
  'chulalongkorn-university-th',
  'vinuniversity-vn',
] as const;

/** Universités d'Europe déjà lues par le premier site (cours donnés en anglais) : mêmes branche et commande que l'Asie. */
export const UNIVERSITES_REPRISES_EUROPE = [
  'aalto-university-fi',
  'chalmers-tekniska-hogskola-se',
  'ecole-polytechnique-federale-epf-lausanne-ch',
  'kungliga-tekniska-hogskolan-kth-se',
  'lunds-universitet-se',
  'uppsala-universitet-se',
] as const;

/** Universités d'Europe lues dans leurs catalogues officiels depuis le 23 déc. 2026 : `npm run lire-europe`. */
export const UNIVERSITES_LUES_EUROPE = [
  'centrale-mediterranee-ex-ecole-centrale-marseille-fr',
  'centralesupelec-fr',
  'ceske-vysoke-uceni-technicke-v-praze-cz',
  'ecole-centrale-nantes-fr',
  'ecole-nationale-superieure-de-techniques-avancees-fr',
  'ecole-polytechnique-fr',
  'eurecom-fr',
  'ghent-university-be',
  'grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr',
  'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr',
  'grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr',
  'grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr',
  'grenoble-inp-polytech-grenoble-fr',
  'imt-mines-albi-fr',
  'imt-mines-ales-fr',
  'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr',
  'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr',
  'johannes-kepler-universitat-linz-at',
  'karlsruher-institut-fur-technologie-de',
  'katholieke-universiteit-leuven-ku-leuven-be',
  'lulea-tekniska-universitet-se',
  'lut-university-fi',
  'mines-saint-etienne-fr',
  'norges-teknisk-naturvitenskapelige-universitet-no',
  'politecnico-di-torino-it',
  'technische-universitat-clausthal-de',
  'technische-universitat-darmstadt-de',
  'technische-universitat-dresden-de',
  'technische-universitat-munchen-tum-de',
  'technische-universiteit-eindhoven-nl',
  'tecnico-lisboa-ist-pt',
  'telecom-paris-fr',
  'telecom-sudparis-fr',
  'trinity-college-dublin-ie',
  'universidad-de-malaga-es',
  'universidad-de-sevilla-es',
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es',
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es',
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es',
  'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es',
  'universita-di-bologna-it',
  'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es',
  'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es',
  'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es',
  'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es',
  'universitat-politecnica-de-valencia-es',
  'universite-catholique-de-louvain-be',
  'universite-de-liege-be',
  'universite-de-technologie-de-compiegne-fr',
  'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be',
  'vilnius-gediminas-technical-university-lt',
  'wroclaw-university-of-science-and-technology-pl',
] as const;

/**
 * Universités dont les cours sont comparés et affichés, une fois leurs paires relues à l'aveugle. Hors de Corée,
 * seulement les cours donnés en anglais (22 déc. 2026) ; preuves dans data/preuves/langue-asie.md.
 */
export const UNIVERSITES_RETENUES = [
  ...UNIVERSITES_COREE,
  ...UNIVERSITES_REPRISES,
  ...UNIVERSITES_LUES,
  ...UNIVERSITES_REPRISES_EUROPE,
  ...UNIVERSITES_LUES_EUROPE,
] as const;


/** Copies brutes des pages officielles lues pour les cours des universités (non versionnées, comme data/raw). */
export const DOSSIER_COPIES_HOTES = 'data/raw/mvp-cours-hotes';
/** Vecteurs déjà calculés par le modèle (non versionnés) : `npm run donnees` ne lit que les textes nouveaux. */
export const DOSSIER_VECTEURS = 'data/raw/vecteurs';

/** Cours des universités tels que collectés, avec leurs descriptions (versionnés ; lus par `npm run donnees`). */
export const DOSSIER_COLLECTE_HOTES = 'data/mvp/cours-hotes';

/** Preuve des descriptions introuvables (pages lues, cours sans description). */
export const PREUVE_DESCRIPTIONS = 'data/preuves/descriptions-cours-hotes.md';

/** Version du critère de ressemblance (gelée, data/criterion/v2 ; comparaison avec v1 : data/criterion/v2/COMPARAISON.md). */
export const CRITERE = 'v2';

/** Relecture à l'aveugle des paires affichées (versionnée). */
export const RELECTURE = 'data/mvp/relecture-LOG.json';
/** Descriptions qui ne sont pas publiées en anglais, traduites par une IA pour le calcul seulement. */
export const TRADUCTIONS = 'data/mvp/traductions-descriptions.json';
/** Cours rapprochés par leur titre seulement, faute de description publiée. */
export const TITRES_SEMBLABLES = 'data/mvp/titres-semblables.json';
/** Traductions des fiches de cours POSTECH : hors de git, comme les fiches. */
export const TRADUCTIONS_HORS_GIT = `${DOSSIER_COPIES_HOTES}/traductions-postech.json`;

/** Preuve des cours de grille sans notions (description absente de la page du programme). */
export const PREUVE_NOTIONS = 'data/preuves/notions-cours-poly.md';

/**
 * Universités qui ferment leurs cours de cycles supérieurs aux étudiants de bac, et la phrase de leur fiche MoveOn qui
 * le dit (vérifiée à chaque calcul dans data/universities.json) : ces cours ne sont pas comparés.
 */
export const CYCLES_SUP_FERMES: Record<string, string> = {
  'kaist-kr': 'Students are not allowed to register for courses from different levels of degree program.',
  'korea-kr': 'Les étudiants de premier cycle ne sont pas autorisés à prendre des cours de deuxième cycle.',
};

/**
 * Universités dont les cours collectés viennent des listes de cours donnés au printemps et à l'automne 2026 (pour Korea
 * University, celles des étudiants en échange). Un cours ajouté du catalogue n'y est donc pas : le site le dit. Les
 * listes de KAIST sont celles des départements, sans session : rien à dire.
 */
export const LISTES_DE_SESSION: ReadonlySet<string> = new Set(['korea-kr', 'postech-kr', 'snu-kr']);

/**
 * Cours du catalogue publiés avec la description d'un autre cours, et le code de cet autre cours (un test vérifie que les
 * deux textes sont encore les mêmes). Ils sont listés sans description : les comparer donnerait l'avis d'un autre cours.
 */
export const DESCRIPTION_D_UN_AUTRE_COURS: Readonly<Record<string, string>> = {
  // « 인공신경망 » (réseaux de neurones) porte le texte de « 자연언어처리 » (langage naturel).
  'snu-kr:4190.676': 'snu-kr:4190.678',
};

/** Résumé versionné du calcul des correspondances (répartition des % par université). */
export const CORRESPONDANCES_RESUME = 'data/mvp/correspondances-LOG.md';

/**
 * Descriptions qui nomment une personne (auteur d'un manuel cité) : leur texte reste hors de git, dans
 * TEXTES_HORS_GIT, comme les fiches de cours POSTECH (décision du 15 déc. 2026).
 */
export const DESCRIPTIONS_NOMINATIVES: Record<string, string[]> = {
  'kaist-kr': ['EE.49904(071)'],
  'ntu-tw': ['CSIE5648', 'EE2011', 'EE5055', 'MATH5383'],
  'nycu-tw': ['EEIE30010', 'EEIE30089', 'IIAI30013'],
  'sciencetokyo-jp': ['EEE.D431'],
  'ecole-polytechnique-federale-epf-lausanne-ch': ['CS-463', 'CS-727', 'EE-735'],
};

/** Texte des descriptions nominatives (non versionné, écrit par `npm run cours-hotes` et `npm run cours-repris`). */
export const TEXTES_HORS_GIT = `${DOSSIER_COPIES_HOTES}/textes-hors-git.json`;

/** Pourquoi les cours d'une université partenaire ne sont pas sur le site (vérifié, une phrase montrée à l'étudiant). */
export const UNIVERSITES_NON_LUES = 'data/mvp/universites-non-lues.json';
