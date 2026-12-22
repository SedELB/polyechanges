import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { Correspondance, JugementRelecture, Relecture } from '../../../shared/mvp/index.js';

/** Du plus sévère au moins sévère. */
const JUGEMENTS = ['pas-equivalent', 'faible', 'moyenne', 'elevee'] as const satisfies readonly JugementRelecture[];

const avis = z.strictObject({ jugement: z.enum(JUGEMENTS), raison: z.string().min(1) });

const schema = z.strictObject({
  methode: z.string().min(1),
  relueLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paires: z.array(
    z.strictObject({
      universite: z.string(),
      sigle: z.string(),
      coursHote: z.string(),
      /** Empreinte des deux descriptions lues par le juge (`empreintePaire`). */
      empreinte: z.string().regex(/^[0-9a-f]{16}$/),
      /** `true` : paire tirée au hasard parmi celles que le critère écarte, pour vérifier les juges. */
      temoin: z.boolean(),
      avis: z.array(avis).min(1).max(2),
    }),
  ),
});

export type FichierRelecture = z.infer<typeof schema>;
export type PaireRelue = FichierRelecture['paires'][number];

export interface TextesPaire {
  poly: string;
  hote: { titre: string; description: string; plan: string | null };
}

/** Change dès qu'une des deux descriptions change : la relecture ne vaut alors plus. */
export function empreintePaire(t: TextesPaire): string {
  return createHash('sha256').update(JSON.stringify([t.poly, t.hote.titre, t.hote.description, t.hote.plan])).digest('hex').slice(0, 16);
}

export function lireRelecture(chemin: string): FichierRelecture {
  const f = schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));
  const cles = f.paires.map((p) => `${p.universite}|${p.sigle}|${p.coursHote}`);
  if (new Set(cles).size !== cles.length) throw new Error(`${chemin} : une paire est relue deux fois`);
  return f;
}

/** L'avis retenu : le plus sévère, quand deux juges ont lu la paire. */
export function avisRetenu(p: PaireRelue): PaireRelue['avis'][number] {
  return [...p.avis].sort((a, b) => JUGEMENTS.indexOf(a.jugement) - JUGEMENTS.indexOf(b.jugement))[0];
}

/** Ajoute à chaque correspondance sa relecture, ou `null` si la paire n'a pas été relue avec ces descriptions. */
export function ajouterRelectures(
  universite: string,
  correspondances: readonly Omit<Correspondance, 'relecture'>[],
  relecture: FichierRelecture,
  empreinte: (sigle: string, coursHote: string) => string,
): Correspondance[] {
  const relues = new Map(relecture.paires.filter((p) => p.universite === universite).map((p) => [`${p.sigle}|${p.coursHote}`, p]));
  return correspondances.map((c) => {
    const p = relues.get(`${c.sigle}|${c.coursHote}`);
    let r: Relecture | null = null;
    if (p && p.empreinte === empreinte(c.sigle, c.coursHote)) {
      const a = avisRetenu(p);
      r = { jugement: a.jugement, raison: a.raison, relueLe: relecture.relueLe };
    }
    return { ...c, relecture: r };
  });
}
