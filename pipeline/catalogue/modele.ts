import { z } from 'zod';

/** Nos catégories, choisies le 22 décembre 2026. La clé va dans le fichier, le nom sert à l'affichage. */
export const CATEGORIES = {
  programmation: 'Programmation et langages',
  algorithmes: 'Algorithmes et théorie',
  'genie-logiciel': 'Génie logiciel',
  systemes: 'Systèmes et infonuagique',
  reseaux: 'Réseaux et communications',
  securite: 'Sécurité',
  donnees: 'Données et bases de données',
  ia: 'Intelligence artificielle',
  images: 'Infographie, vision, médias',
  interfaces: 'Interfaces et Web',
  architecture: 'Architecture et embarqué',
  robotique: 'Robotique et commande',
  circuits: 'Circuits et semi-conducteurs',
  'ondes-energie': 'Ondes, optique et énergie',
  'maths-signal': 'Mathématiques et signal',
  'projets-recherche': 'Projets, séminaires, recherche',
} as const;
export type Categorie = keyof typeof CATEGORIES;
const categorie = z.enum(Object.keys(CATEGORIES) as [Categorie, ...Categorie[]]);
/** La principale d'abord. Vide quand la page ne dit pas de quoi parle le cours (« Sujets spéciaux » sans sujet). */
const categories = z.array(categorie).max(2);

const langue = z.enum(['ko', 'en', 'zh']);
const texte = z.string().min(1);
/**
 * Texte publié par l'université, avec ses traductions. `null` : pas encore traduit. `enPublie` : la version anglaise
 * vient de l'université ; sinon, c'est notre traduction.
 */
const texteTraduit = z.object({
  original: texte,
  langueOriginale: langue,
  fr: texte.nullable(),
  en: texte.nullable(),
  enPublie: z.boolean(),
});
const source = z.object({
  url: z.url(),
  /** Date, avec l'heure quand elle est connue. */
  consulteLe: z.union([z.iso.datetime(), z.iso.date()]),
  /** Empreinte de la page ; `null` pour une liste lue avant ce catalogue. */
  sha256: z.string().length(64).nullable(),
});
const coursLie = z.object({ code: texte.nullable(), titre: texte });

/** Un cours = un document : le fichier est un tableau que `mongoimport --jsonArray` lit tel quel. */
export const coursCatalogue = z.object({
  _id: texte,
  universite: texte,
  departement: z.enum(['informatique', 'genie-electrique', 'intelligence-artificielle', 'mathematiques', 'autre']),
  code: texte,
  /** Le même cours sous le code d'un autre département (« EECE100/DISU101 »). */
  autresCodes: z.array(texte),
  /** `null` : l'université ne le dit pas. */
  niveau: z.enum(['premier-cycle', 'cycles-superieurs']).nullable(),
  titre: texteTraduit,
  /** `null` : aucune description publiée, ou seulement une fiche d'enseignant (POSTECH), qui n'est pas reprise ici. */
  description: texteTraduit.nullable(),
  /** `null` : pas encore classé. */
  categories: categories.nullable(),
  credits: z.number().positive().nullable(),
  /** Heures par semaine. */
  heures: z.object({ cours: z.number(), laboratoire: z.number(), travauxDiriges: z.number().positive().optional() }).nullable(),
  type: z.object({ original: texte, fr: texte }).nullable(),
  /** `texte` garde la nuance « printemps et automne » ou « printemps ou automne ». */
  sessions: z.object({ liste: z.array(z.enum(['printemps', 'automne'])).min(1), texte }).nullable(),
  /** Domaines affichés par l'université. */
  domainesPublies: z.array(texte),
  prealables: z.array(coursLie),
  recommandes: z.array(coursLie),
  source,
  /** Quand la description vient d'une autre page que le cours ; `null` sinon. */
  sourceDescription: source.nullable(),
  /** Qui a traduit et classé : jamais l'université. */
  traitement: z.object({ par: texte, le: z.iso.date() }).nullable(),
});
export type CoursCatalogue = z.infer<typeof coursCatalogue>;

/** Ce que le lecteur tire des pages, avant traduction. */
export type CoursLu = Omit<CoursCatalogue, 'titre' | 'description' | 'categories' | 'traitement'> & {
  titre: string;
  /** Titre anglais publié à côté d'un titre coréen. */
  titreAnglais: string | null;
  description: string | null;
  /** Donnée quand la description est en chinois : un titre ou un texte anglais peut citer quelques mots chinois. */
  langueDescription?: 'zh';
};

/** `en` seulement quand l'université ne publie pas de version anglaise. */
const traduit = z.object({ fr: texte, en: texte.optional() });
export const traduction = z.object({
  /** Empreinte du texte traduit : si la page change, la traduction n'est plus utilisée. */
  empreinte: texte,
  titre: traduit,
  description: traduit.nullable(),
  categories,
});
export type Traduction = z.infer<typeof traduction>;
export const fichierTraductions = z.object({ par: texte, le: z.iso.date(), cours: z.record(texte, traduction) });
export type FichierTraductions = z.infer<typeof fichierTraductions>;
