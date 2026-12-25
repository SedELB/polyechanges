/** Les universités dont l'offre complète est lue : un fichier chacune, trouvé tout seul. */
import { readdirSync } from 'node:fs';
import type { CoursOffre } from '../modele.js';
import type { UniversiteOffre } from '../lecteur.js';

const fichiers = readdirSync(new URL('.', import.meta.url))
  .filter((f) => /-[a-z]{2}\.ts$/.test(f))
  .sort();

export const UNIVERSITES: Readonly<Record<string, UniversiteOffre>> = Object.fromEntries(
  await Promise.all(
    fichiers.map(async (f) => {
      const id = f.slice(0, -3);
      const { default: u } = (await import(/* @vite-ignore */ `./${id}.ts`)) as { default: UniversiteOffre };
      if (u.universite !== id) throw new Error(`${f} annonce ${u.universite}`);
      return [id, u] as const;
    }),
  ),
);

export const OUVERTS: Readonly<Record<string, (c: CoursOffre) => boolean>> = Object.fromEntries(Object.entries(UNIVERSITES).map(([id, u]) => [id, u.ouvert]));
