/** L'offre de cours complète d'une université, tous départements confondus : `data/offre/<universite>.json`. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const DOSSIER_OFFRE = 'data/offre';

export const coursOffre = z.strictObject({
  /** Code, suivi du numéro de la variante d'un cours à sujet variable : « CS.49900(144) ». */
  id: z.string().min(1),
  /** Titre anglais publié. */
  titre: z.string().min(1),
  titreOriginal: z.string().min(1),
  departement: z.string().min(1),
  niveau: z.enum(['premier-cycle', 'cycles-superieurs']),
  /** Ouvert aux deux cycles (« Y », cross-listed). */
  deuxCycles: z.boolean(),
  /** Type publié : « Major Elective », « Thesis Research(MA/phD) »… ; `null` s'il n'y en a pas. */
  type: z.string().min(1).nullable(),
  /** `null` si la liste n'en publie pas. */
  credits: z.number().nullable(),
  /** Heures par semaine : cours, laboratoire ; deux zéros si elles ne sont pas publiées. */
  heures: z.tuple([z.number(), z.number()]),
  /** Sessions où il est offert, parmi celles du fichier ; vide seulement dans un catalogue. */
  sessions: z.array(z.string()),
  /** Annoncé en anglais dans au moins une session. */
  anglais: z.boolean(),
  /** Annoncé en français dans au moins une session. */
  francais: z.literal(true).optional(),
  /** La page officielle qui le décrit, quand la liste vient de plusieurs documents. */
  lien: z.url().optional(),
});
export type CoursOffre = z.infer<typeof coursOffre>;

const source = z.strictObject({ url: z.url(), consulteLe: z.iso.datetime() });
/** Une phrase officielle, telle qu'écrite dans la page. */
const preuve = source.extend({ texte: z.string().min(1) });
export type Preuve = z.infer<typeof preuve>;

/** L'université ne dit pas quels cours elle ouvre aux échanges : c'est son catalogue, sans session, et le site le dit. */
const catalogue = z.strictObject({
  /** Les années qu'il couvre, si le document les dit : « 2024 ». */
  annees: z.string().min(1).optional(),
  /** Où un étudiant peut le vérifier, si ce n'est pas la page de la règle. */
  verifier: z.url().optional(),
});

export const fichierOffre = z.strictObject({
  universite: z.string().min(1),
  source,
  catalogue: catalogue.optional(),
  /** Qui, parmi les étudiants en échange, a le droit de prendre ces cours. */
  regle: preuve.optional(),
  /** Ce qui dit la langue des cours, quand la liste ne la donne pas cours par cours. */
  langue: preuve.optional(),
  /** « 2026-1 » : printemps ; « 2026-3 » : automne ; « 2026-2027 » : l'année, sans dire quand chaque cours se donne. */
  sessions: z.array(z.string().regex(/^\d{4}-(?:[13]|\d{4})$/)),
  cours: z.array(coursOffre),
}).refine((o) => [o.sessions, ...o.cours.map((c) => c.sessions)].every((s) => (s.length === 0) === (o.catalogue !== undefined)), "une session manque, ou un catalogue en annonce une");
export type FichierOffre = z.infer<typeof fichierOffre>;

/** Cours de l'offre au même sujet qu'un cours de Poly, d'après leur titre : `data/offre/<universite>.semblables.json`. */
const semblables = z.strictObject({
  methode: z.string().min(1),
  relueLe: z.iso.date(),
  /** Par code : le titre qui a été lu, et les cours de Poly du même sujet. */
  cours: z.record(z.string(), z.strictObject({ titre: z.string().min(1), sigles: z.array(z.string()).min(1) })),
});
export type Semblables = z.infer<typeof semblables>;

/** L'offre d'une université, ou `null` si elle n'est pas collectée. */
export function lireOffre(universite: string): FichierOffre | null {
  const chemin = join(DOSSIER_OFFRE, `${universite}.json`);
  return existsSync(chemin) ? fichierOffre.parse(JSON.parse(readFileSync(chemin, 'utf8'))) : null;
}

/** Les titres rapprochés d'une université, ou `null` si personne ne les a lus. */
export function lireSemblables(universite: string): Semblables | null {
  const chemin = join(DOSSIER_OFFRE, `${universite}.semblables.json`);
  return existsSync(chemin) ? semblables.parse(JSON.parse(readFileSync(chemin, 'utf8'))) : null;
}

/** Les universités dont l'offre est collectée. */
export const universitesOffre = (): string[] =>
  readdirSync(DOSSIER_OFFRE).flatMap((f) => /^([a-z0-9-]+-[a-z]{2})\.json$/.exec(f)?.[1] ?? []).sort();

/** Un cours par ligne : une relecture du fichier montre ce qui a changé. */
export function texteOffre({ cours, ...tete }: FichierOffre): string {
  const debut = JSON.stringify(tete, null, 2).replace(/\n\}$/, '');
  return `${debut},\n  "cours": [\n${cours.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`;
}
