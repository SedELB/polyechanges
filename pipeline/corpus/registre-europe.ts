/** Les universités européennes du corpus. Celles dont le catalogue ne se lit pas gardent les cours que notre site connaît déjà. */
import type { Copies } from './copies.js';
import { telechargerDocuments } from './documents.js';
import { LISTES_EUROPE } from './europe-listes.js';
import type { Cours, Langue } from './modele.js';
import { lireBologne, professeursBologne } from './universites/bologne.js';
import * as espagne from './universites/espagne.js';
import { lireGuideProgramme, professeursGuideProgramme } from './universites/guides-programme.js';
import * as ecoles from './universites/ecoles-francaises.js';
import * as fiches from './universites/fiches-europe.js';
import { lireIst, professeursIst, telechargerIst } from './universites/ist.js';
import { lireBruxelles, professeursBruxelles } from './universites/bruxelles.js';
import { lireDublin, lireGand, lireNantes, professeursNantes } from './universites/pdf-europe.js';
import { lireEebe, lireEetac, lireEtsetb, lireFib, professeursFib } from './universites/barcelone.js';
import { lireValence } from './universites/valence.js';
import { AALTO, lireSisu, LUT, telechargerSisu } from './universites/sisu.js';

interface Europe { nom: string; pays: string; langue: Exclude<Langue, 'mixte'>; couverture: string; telecharger: () => Promise<void>; lire: (c: Copies) => Cours[] | Promise<Cours[]>; professeurs?: (c: Copies) => string[] | Promise<string[]> }

/** Un catalogue suivi depuis ses listes officielles (`europe-listes.ts`). */
const suivi = (id: string, nom: string, pays: string, langue: Europe['langue'], couverture: string, lire: Europe['lire'], professeurs?: Europe['professeurs']): Record<string, Europe> => ({
  [id]: { nom, pays, langue, couverture, telecharger: () => telechargerDocuments(id, LISTES_EUROPE[id]!), lire, ...(professeurs && { professeurs }) },
});
const synapses = (id: string, nom: string): Record<string, Europe> =>
  suivi(id, nom, 'France', 'fr', 'Toutes les unités d’enseignement de 2026-2027 publiées dans Synapses, le registre de l’école, tous diplômes confondus.', fiches.lireSynapses(id), fiches.professeursSynapses);
const grenoble = (id: string, nom: string, options: Parameters<typeof ecoles.lireGrenoble>[1] = {}, couverture = 'Les cours des syllabus de semestre de l’école, moins les fiches dont l’emploi du temps date d’avant 2025.'): Record<string, Europe> =>
  suivi(id, nom, 'France', 'fr', couverture, ecoles.lireGrenoble(id, options), ecoles.professeursGrenoble);

/** Leur catalogue complet ne se lit pas encore, ou pas du tout : seulement les cours en génie que le site connaît déjà. */
const CONNUES: readonly (readonly [string, string, string, Europe['langue']])[] = [
  ['centrale-mediterranee-ex-ecole-centrale-marseille-fr', 'Centrale Méditerranée (ex École Centrale Marseille)', 'France', 'fr'],
  ['katholieke-universiteit-leuven-ku-leuven-be', 'Katholieke Universiteit Leuven (KU Leuven)', 'Belgique', 'fr'],
  ['technische-universiteit-eindhoven-nl', 'Technische Universiteit Eindhoven', 'Pays-Bas', 'nl'],
  ['universite-de-technologie-de-compiegne-fr', 'Université de Technologie de Compiègne', 'France', 'fr'],
  ['uppsala-universitet-se', 'Uppsala universitet', 'Suède', 'sv'],
];

export const EUROPE: Record<string, Europe> = {
  ...Object.fromEntries(CONNUES.map(([id, nom, pays, langue]) => [id, { nom, pays, langue, couverture: 'Seulement les cours déjà connus du site : ceux qui ressemblent à un cours du programme de génie logiciel.', telecharger: async () => {}, lire: () => [] }])),
  'aalto-university-fi': { nom: 'Aalto University', pays: 'Finlande', langue: 'fi', couverture: 'Tous les cours du programme 2026-2027 dans Sisu, le registre public de l’université.', telecharger: () => telechargerSisu(AALTO), lire: lireSisu(AALTO) },
  'lut-university-fi': { nom: 'LUT University', pays: 'Finlande', langue: 'fi', couverture: 'Tous les cours du programme 2026-2027 dans Sisu, le registre public de l’université.', telecharger: () => telechargerSisu(LUT), lire: lireSisu(LUT) },
  ...suivi('ecole-polytechnique-federale-epf-lausanne-ch', 'EPFL', 'Suisse', 'fr', 'Toutes les fiches de cours 2026-2027 du plan du site officiel, doctorat compris.', fiches.lireEpfl, fiches.professeursEpfl),
  ...grenoble('grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr', 'Grenoble INP - École Nationale Supérieure d’Informatique et de Mathématiques Appliquées - ENSIMAG'),
  ...grenoble('grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr', 'Grenoble INP- École d’ingénieurs de la physique, électronique, matériaux- PHELMA'),
  ...grenoble('grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr', 'Grenoble INP- École d’ingénieurs de la conception de produits et de services, de la gestion de production à la logistique- Génie industriel'),
  ...grenoble('grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr', 'Grenoble INP- École d’ingénieurs des systèmes avancés et des réseaux- ESISAR', { anneeMin: 2022 }, 'Les fiches de cours de 2022-2023 et de 2023-2024, les dernières publiées : l’école n’a pas encore écrit celles de ses nouvelles spécialités.'),
  ...grenoble('grenoble-inp-polytech-grenoble-fr', 'Grenoble INP- Polytech Grenoble', { creditsPublies: false }),
  ...suivi('institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr', 'Institut National des Sciences Appliquees de Toulouse- Groupe des INSA', 'France', 'fr', 'Les enseignements que citent les pages de programme : les trois premières années et toutes les spécialités. L’école ne publie ni code ni nom de professeur.', ecoles.lireInsa),
  ...suivi('ecole-centrale-nantes-fr', 'Ecole Centrale Nantes', 'France', 'fr', 'Les syllabus en anglais des options d’ingénieur, des masters et du bac en génie, avec les spécialités par apprentissage. Le tronc commun d’ingénieur n’en a pas.', lireNantes, professeursNantes),
  ...suivi('universitat-politecnica-de-valencia-es', 'Universitat Politècnica de València', 'Espagne', 'es', 'La liste officielle 2026-2027 des cours en anglais pour les étudiants en échange, toutes écoles. Sans description : les guides de cours sont interdits aux lecteurs automatiques.', lireValence),
  ...suivi('universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es', 'Universitat Politècnica de Catalunya-Facultat d’Informatica de Barcelona- FIB', 'Espagne', 'es', 'Le catalogue 2026-2027 pour les étudiants en échange, et toutes les fiches de cours des bacs et des masters.', lireFib, professeursFib),
  ...suivi('inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr', 'INP Toulouse- École Nationale Supérieure d’Électrotechnique, d’Électronique, d’Informatique, d’Hydraulique et des Télécommunications (ENSEEIHT)', 'France', 'fr', 'Toutes les unités et matières des trois diplômes d’ingénieur, sans l’apprentissage, lues en anglais.', ecoles.lireN7),
  ...suivi('universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es', 'Universitat Politècnica de Catalunya- Escola d’Enginyeria de Barcelona Est - EEBE', 'Espagne', 'es', 'Les deux listes 2026-2027 des cours en anglais pour les étudiants en échange. Sans crédits ni description : les guides de cours sont interdits aux lecteurs automatiques.', lireEebe),
  ...suivi('universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es', 'Universitat Politècnica de Catalunya- Escola d’Enginyeria de Telecomunicació i Aeroespacial de Castelldefels- EETAC', 'Espagne', 'es', 'La liste 2026-2027 des cours en anglais pour les étudiants en échange. Sans description : les guides de cours sont interdits aux lecteurs automatiques.', lireEetac),
  ...suivi('universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es', 'Universitat Politècnica de Catalunya- Escola Tècnica Superior d’Enginyeria de Telecomunicació de Barcelona- ETSETB', 'Espagne', 'es', 'Les cours des trois masters donnés en anglais. Le catalogue de l’école et les guides de cours sont interdits aux lecteurs automatiques.', lireEtsetb),
  ...suivi('universidad-de-malaga-es', 'Universidad de Malaga', 'Espagne', 'es', 'Les cours en anglais du guide 2026-2027 de l’école d’informatique pour les étudiants en échange. Les autres écoles manquent.', espagne.lireMalaga, espagne.professeursMalaga),
  ...suivi('universidad-pontificia-comillas-madrid-icai-school-of-engineering-es', 'Universidad Pontificia Comillas, Madrid- ICAI School of Engineering', 'Espagne', 'es', 'La liste 2026-2027 des cours ouverts aux étudiants en échange, espagnol compris. Les guides sont à une adresse interdite aux lecteurs automatiques : seules les descriptions déjà connues du site y sont.', espagne.lireIcai),
  ...suivi('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es', 'Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros de Telecomunicacion- ETSIT', 'Espagne', 'es', 'La liste des cours en anglais pour les étudiants en échange, avec le guide de chaque cours.', espagne.lireUpm('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es', true), espagne.professeursUpm),
  ...suivi('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es', 'Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros Industriales- ETSII', 'Espagne', 'es', 'La liste des cours en anglais pour les étudiants en échange, avec le guide de chaque cours.', espagne.lireUpm('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es', true), espagne.professeursUpm),
  ...suivi('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es', 'Universidad Politécnica de Madrid- Escuela Tecnica Superior de Ingenieros Informaticos- ETSIINF', 'Espagne', 'es', 'Les cours en anglais du master en génie logiciel (EMSE). Le site de l’école interdit la lecture automatique.', espagne.lireUpm('universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es', null), espagne.professeursUpm),
  ...suivi('universita-di-bologna-it', 'Universita di Bologna', 'Italie', 'it', 'Tous les cours 2026-2027 donnés en anglais en ingénierie, sciences, statistique, économie et gestion.', lireBologne, professeursBologne),
  ...suivi('karlsruher-institut-fur-technologie-de', 'Karlsruher Institut für Technologie', 'Allemagne', 'de', 'Les modules en anglais du guide du master en informatique (hiver 2026-2027). Les autres facultés manquent.', lireGuideProgramme('karlsruher-institut-fur-technologie-de'), professeursGuideProgramme),
  ...suivi('technische-universitat-darmstadt-de', 'Technische Universität Darmstadt', 'Allemagne', 'de', 'Les modules en anglais des guides des masters en informatique et en intelligence artificielle (2023, en vigueur).', lireGuideProgramme('technische-universitat-darmstadt-de'), professeursGuideProgramme),
  ...suivi('technische-universitat-clausthal-de', 'Technische Universität Clausthal', 'Allemagne', 'de', 'Les modules en anglais des guides de deux masters : informatique (2021) et fabrication intelligente (2025).', lireGuideProgramme('technische-universitat-clausthal-de'), professeursGuideProgramme),
  ...suivi('mines-saint-etienne-fr', 'Mines Saint-Etienne', 'France', 'fr', 'Toutes les unités du menu des deux cycles d’ingénieur (ISMIN et ICM). Le serveur ne répondait plus le 28 décembre 2026 : seules les fiches d’informatique, de mathématiques et de signal ont une description.', ecoles.lireEmse, ecoles.professeursEmse),
  ...suivi('telecom-sudparis-fr', 'Télécom SudParis', 'France', 'fr', 'Les cours de trois Masters of Science, titres et crédits seulement : les fiches détaillées ne se lisent pas sans session.', ecoles.lireSudParis),
  ...suivi('universidad-de-sevilla-es', 'Universidad de Sevilla', 'Espagne', 'es', 'Toutes les matières de l’école d’ingénieurs (ETSI), espagnol compris, avec leur programme ; la liste 2026-2027 dit lesquelles se donnent en anglais. Les autres écoles manquent.', espagne.lireSeville),
  ...suivi('technische-universitat-dresden-de', 'Technische Universität Dresden', 'Allemagne', 'de', 'Les modules en anglais du master Computational Modeling and Simulation.', lireGuideProgramme('technische-universitat-dresden-de'), professeursGuideProgramme),
  ...suivi('centralesupelec-fr', 'CentraleSupélec', 'France', 'fr', 'Les trois années de la spécialité Informatique du campus de Metz, 2026-2027. Le cursus de Paris-Saclay manque.', lireGuideProgramme('centralesupelec-fr'), professeursGuideProgramme),
  ...suivi('wroclaw-university-of-science-and-technology-pl', 'Wroclaw University of Science and Technology', 'Pologne', 'pl', 'Les programmes en anglais de la faculté d’informatique et de télécommunications (programme 2024-2025, le plus récent).', lireGuideProgramme('wroclaw-university-of-science-and-technology-pl'), professeursGuideProgramme),
  ...suivi('imt-mines-ales-fr', 'IMT Mines Alès', 'France', 'fr', 'Les syllabus 2025-2026 des unités d’enseignement : formation généraliste, et informatique et réseaux par apprentissage.', ecoles.lireAles),
  ...suivi('eurecom-fr', 'Eurecom', 'France', 'fr', 'Tous les cours publiés, la session la plus récente de chacun ; les crédits seulement pour ceux du cursus des étudiants en échange.', ecoles.lireEurecom, ecoles.professeursEurecom),
  ...suivi('ceske-vysoke-uceni-technicke-v-praze-cz', 'ČVUT, Prague', 'Tchéquie', 'cs', 'Les listes complètes des huit facultés en 2026-2027 ; la fiche détaillée des cours donnés en anglais seulement.', fiches.lireCvut, fiches.professeursCvut),
  ...suivi('chalmers-tekniska-hogskola-se', 'Chalmers', 'Suède', 'sv', 'Tous les plans de cours 2026-2027 ; chacun dit s’il est ouvert aux étudiants en échange.', fiches.lireChalmers, fiches.professeursChalmers),
  ...suivi('lunds-universitet-se', 'Lunds universitet (LTH)', 'Suède', 'sv', 'Tous les cours 2026-2027 de la faculté de génie (LTH) ; la liste officielle dit lesquels conviennent aux étudiants en échange. Les autres facultés ne sont pas lues.', fiches.lireLund, fiches.professeursLund),
  ...suivi('kungliga-tekniska-hogskolan-kth-se', 'KTH', 'Suède', 'sv', 'Tous les cours des départements actuels et leur plan publié.', fiches.lireKth, fiches.professeursKth),
  ...suivi('universite-de-liege-be', 'Université de Liège', 'Belgique', 'fr', 'Les unités d’enseignement 2026-2027 de tous les programmes de bachelier et de master.', fiches.lireLiege, fiches.professeursLiege),
  ...suivi('norges-teknisk-naturvitenskapelige-universitet-no', 'NTNU', 'Norvège', 'no', 'Tous les cours de la liste officielle, avec leur fiche 2026-2027.', fiches.lireNtnu, fiches.professeursNtnu),
  ...suivi('technische-universitat-munchen-tum-de', 'TUM', 'Allemagne', 'de', 'Les modules que l’université publie dans son interface publique : chimie, informatique, électrotechnique, mathématiques, gestion, environnement.', fiches.lireTum, fiches.professeursTum),
  ...suivi('politecnico-di-torino-it', 'Politecnico di Torino', 'Italie', 'it', 'Les cours des programmes de licence et de master, d’après leur plan 2026-2027.', fiches.lireTurin, fiches.professeursTurin),
  ...suivi('universite-catholique-de-louvain-be', 'UCLouvain', 'Belgique', 'fr', 'Les unités d’enseignement 2026-2027 de tous les programmes ; les pages de programme disent lesquelles sont ouvertes aux étudiants en échange.', fiches.lireLouvain, fiches.professeursLouvain),
  ...suivi('johannes-kepler-universitat-linz-at', 'Johannes Kepler Universität Linz', 'Autriche', 'de', 'Les cours des programmes en vigueur dans le guide des études ; les programmes en extinction sont laissés.', fiches.lireLinz, fiches.professeursLinz),
  'lulea-tekniska-universitet-se': {
    nom: 'Luleå tekniska universitet', pays: 'Suède', langue: 'sv', couverture: 'Toutes les pages de cours du plan du site, et le plan de cours de l’occasion la plus récente.',
    telecharger: async () => { await telechargerDocuments('lulea-tekniska-universitet-se', LISTES_EUROPE['lulea-tekniska-universitet-se']!); await fiches.telechargerLulea(); }, lire: fiches.lireLulea,
  },
  ...suivi('vilnius-gediminas-technical-university-lt', 'VILNIUS TECH', 'Lituanie', 'lt', 'Les listes officielles des cours en anglais ouverts aux étudiants en échange, toutes facultés, automne et printemps.', fiches.lireVilnius, undefined),
  ...suivi('trinity-college-dublin-ie', 'Trinity College Dublin', 'Irlande', 'en', 'Le répertoire officiel des modules 2026-2027 pour les étudiants en visite, école par école : titres, crédits et session. Quelques écoles décrivent leurs modules sans donner les crédits : ces modules manquent.', lireDublin, undefined),
  ...suivi('universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be', 'Université libre de Bruxelles (École polytechnique de Bruxelles)', 'Belgique', 'fr', 'Les cours 2026-2027 de tous les programmes de bachelier et de master publiés au plan du site. Le département est le code de discipline de chaque cours.', lireBruxelles, professeursBruxelles),
  ...suivi('ghent-university-be', 'Ghent University', 'Belgique', 'nl', 'Les fiches 2026-2027 de tous les cours des programmes publiés en anglais.', lireGand, undefined),
  'tecnico-lisboa-ist-pt': { nom: 'Instituto Superior Técnico', pays: 'Portugal', langue: 'pt', couverture: 'Tous les cours de 2026-2027 de l’interface publique de l’école ; le programme de 1 024 sur 2 669 seulement, le serveur limitant les lectures.', telecharger: telechargerIst, lire: lireIst, professeurs: professeursIst },
  ...synapses('ecole-polytechnique-fr', 'École Polytechnique'),
  ...synapses('ecole-nationale-superieure-de-techniques-avancees-fr', 'ENSTA'),
  ...synapses('telecom-paris-fr', 'Télécom Paris'),
  ...synapses('imt-mines-albi-fr', 'IMT Mines Albi'),
};
