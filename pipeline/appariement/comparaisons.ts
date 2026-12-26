/**
 * Les cours comparés directement : deux cours d'une même université, de même avis, dont les textes complets ont été lus l'un
 * à côté de l'autre. Une lecture vaut mieux qu'une estimation : elle passe devant le moteur, jamais devant l'avis des juges.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { Correspondance } from '../../shared/mvp/index.js';

export const COMPARAISONS = 'data/appariement/comparaisons.json';

const empreinte = z.string().regex(/^[0-9a-f]{16}$/);
const schema = z.strictObject({
  methode: z.string().min(1),
  lueLe: z.iso.date(),
  paires: z.array(
    z.strictObject({
      sigle: z.string().min(1),
      universite: z.string().min(1),
      devant: z.string().min(1),
      derriere: z.string().min(1),
      raison: z.string().min(1),
      /** `empreintePaire` des deux cours : la comparaison ne vaut plus dès qu'un texte change. */
      empreintes: z.strictObject({ devant: empreinte, derriere: empreinte }),
    }),
  ),
});
export type FichierComparaisons = z.infer<typeof schema>;
export type Comparaison = FichierComparaisons['paires'][number];

export const lireComparaisons = (chemin = COMPARAISONS): FichierComparaisons => schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));

/** Moins que l'écart entre deux compatibilités publiées (0,001) : juste devant l'autre cours, et derrière tous ceux qui le précèdent. */
const JUSTE_DEVANT = 0.0005;

/** Donne un `ordre` aux cours préférés. `perimees` : les comparaisons dont un texte a changé, à refaire. */
export function appliquerComparaisons(
  universite: string,
  correspondances: readonly Correspondance[],
  comparaisons: readonly Comparaison[],
  empreinteDe: (sigle: string, coursHote: string) => string,
): { paires: Correspondance[]; perimees: Comparaison[] } {
  const paires = [...correspondances];
  const perimees: Comparaison[] = [];
  for (const c of comparaisons.filter((x) => x.universite === universite)) {
    const [devant, derriere] = [c.devant, c.derriere].map((code) => paires.findIndex((x) => x.sigle === c.sigle && x.coursHote === code));
    if (devant < 0 || derriere < 0) continue;
    if (empreinteDe(c.sigle, c.devant) !== c.empreintes.devant || empreinteDe(c.sigle, c.derriere) !== c.empreintes.derriere) {
      perimees.push(c);
      continue;
    }
    const note = (i: number): number => paires[i].ordre ?? paires[i].compatibilite ?? 0;
    if (note(devant) <= note(derriere)) paires[devant] = { ...paires[devant], ordre: Math.round((note(derriere) + JUSTE_DEVANT) * 10000) / 10000 };
  }
  return { paires, perimees };
}
