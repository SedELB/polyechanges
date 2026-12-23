import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import type { CollecteHotes, CoursCollecte } from './coursHotes.js';

/**
 * Descriptions publiées seulement en français ou dans une autre langue d'Europe, traduites en anglais par une IA
 * (`data/mvp/traductions-descriptions.json`). Le modèle du critère gelé ne lit que l'anglais : la traduction ne sert
 * qu'au calcul des notions. Les juges lisent toujours le texte publié, et le site dit que le texte a été traduit.
 */
const textes = z.object({ titre: z.string().min(1), texte: z.string().min(20), plan: z.string().nullable() });
const schema = z.object({
  methode: z.string().min(1),
  /** Clé : `<universite>|<code>`. */
  descriptions: z.record(z.string(), textes.extend({ empreinte: z.string().regex(/^[0-9a-f]{16}$/) })),
});

export type TextesCalcul = z.infer<typeof textes>;
export type Traductions = z.infer<typeof schema>['descriptions'];

export const lireTraductions = (chemin: string): Traductions =>
  existsSync(chemin) ? schema.parse(JSON.parse(readFileSync(chemin, 'utf8'))).descriptions : {};

/** Empreinte du texte publié : une fiche qui change après la traduction n'est plus comparée avec l'ancien texte. */
export const empreinteDescription = (c: Pick<CoursCollecte, 'titre' | 'description'>): string =>
  createHash('sha256')
    .update(JSON.stringify([c.titre, c.description?.texte ?? null, c.description?.plan ?? null]))
    .digest('hex')
    .slice(0, 16);

/** Joint à chaque cours la traduction de sa description, quand elle est encore celle du texte publié. */
export function ajouterTraductions(collecte: CollecteHotes, traductions: Traductions): CollecteHotes {
  return {
    ...collecte,
    cours: collecte.cours.map((c) => {
      const t = traductions[`${collecte.universite}|${c.code}`];
      if (!t || (c.description?.langue !== 'fr' && c.description?.langue !== 'autre') || t.empreinte !== empreinteDescription(c)) return c;
      return { ...c, pourCalcul: { titre: t.titre, texte: t.texte, plan: t.plan } };
    }),
  };
}
