import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { CoursHote, FichierCoursHotes, Source } from '../../../shared/mvp/index.js';

/**
 * Cours des universités partenaires tels que collectés (fichier versionné `data/mvp/cours-hotes/<universite>.json`) :
 * la liste publiée (base locale, ou export « tel que publié » pour SNU), plus la description quand une page
 * officielle la publie, avec l'adresse, la date et le sha256 de la copie lue. `npm run donnees` n'a besoin que de
 * ces fichiers : ni réseau ni base.
 */
const source = z.object({ url: z.string().url(), consulteLe: z.string().regex(/^\d{4}-\d{2}-\d{2}/) });

const description = z.object({
  texte: z.string().min(20),
  /** Programme des séances, s'il est publié à part (fiches de cours POSTECH). */
  plan: z.string().nullable(),
  langue: z.enum(['en', 'ko']),
  source: source.extend({ sha256: z.string().regex(/^[0-9a-f]{64}$/).nullable() }),
});

const cours = z.object({
  code: z.string().min(1),
  titre: z.string().min(1),
  credits: z.number().nullable(),
  heures: z.string().nullable(),
  niveau: z.enum(['premier-cycle', 'cycles-superieurs']).nullable(),
  source,
  description: description.nullable(),
});

export const schemaCollecte = z.object({
  universite: z.string().regex(/^[a-z0-9-]+$/),
  cours: z.array(cours),
});

export type DescriptionCollectee = z.infer<typeof description>;
export type CoursCollecte = z.infer<typeof cours>;
export type CollecteHotes = z.infer<typeof schemaCollecte>;

export function lireCollecte(chemin: string): CollecteHotes {
  const collecte = schemaCollecte.parse(JSON.parse(readFileSync(chemin, 'utf8')));
  const codes = new Set<string>();
  for (const c of collecte.cours) {
    if (codes.has(c.code)) throw new Error(`${collecte.universite} : cours ${c.code} en double`);
    codes.add(c.code);
  }
  return collecte;
}

/** Niveau publié par la source (« undergrad » / « grad » dans la base et l'export) vers celui du contrat. */
export function niveauPublie(level: string | null | undefined): CoursCollecte['niveau'] {
  if (level === 'undergrad') return 'premier-cycle';
  if (level === 'grad') return 'cycles-superieurs';
  return null;
}

/** Le cours tel que le site le lit : la description n'est pas exportée, seul son lien l'est. */
export function versCoursHote(c: CoursCollecte): CoursHote {
  return {
    id: c.code,
    code: c.code,
    titre: c.titre,
    credits: c.credits,
    heures: c.heures,
    lienDescription: c.description?.source.url ?? null,
    niveau: c.niveau,
    source: { url: c.source.url, consulteLe: c.source.consulteLe } satisfies Source,
  };
}

export function versFichierCoursHotes(collecte: CollecteHotes): FichierCoursHotes {
  return { universite: collecte.universite, cours: collecte.cours.map(versCoursHote) };
}
