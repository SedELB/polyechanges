import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { comparerPaires, placeDe, type ChargeCours, type Correspondance } from '../../../shared/mvp/index.js';

/**
 * Cours comparés par leur titre seulement, quand une des deux descriptions n'est pas publiée (choix de l'utilisateur,
 * 23 déc. 2026). Les titres ont été lus un à un (`data/mvp/titres-semblables.json`) ; l'avis est toujours « faible ».
 */
const schema = z.strictObject({
  methode: z.string().min(1),
  relueLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Cours de Poly sans description, et le cours de Poly décrit qui porte le même titre ou l'a remplacé. */
  sansDescription: z.record(z.string(), z.string()),
  /** Par université, puis par code : le titre publié qui a été lu, et les cours de Poly du même sujet. */
  paires: z.record(z.string(), z.record(z.string(), z.strictObject({ titre: z.string().min(1), sigles: z.array(z.string()).min(1) }))),
});

export type TitresSemblables = z.infer<typeof schema>;

export const lireTitresSemblables = (chemin: string): TitresSemblables => schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));

interface CoursHoteTitre {
  code: string;
  titre: string;
  charge: ChargeCours;
  decrit: boolean;
}

/** Sans description, aucune notion n'est comparée : ni %, ni liste. */
const paireDeTitres = (sigle: string, coursHote: string, poly: ChargeCours, hote: ChargeCours, relecture: Correspondance['relecture']): Correspondance => ({
  sigle,
  coursHote,
  pourcentage: 0,
  notionsCouvertes: [],
  notionsManquantes: [],
  poly,
  hote,
  titreSeul: true,
  relecture,
});

/**
 * Les paires lues dans les titres. Une paire dont le cours d'accueil a changé de titre, ou n'est plus dans la collecte,
 * est laissée de côté. `poly` : charge des cours de Poly comparés, et de ceux dont la description n'est pas publiée.
 */
export function pairesDeTitres(universite: string, hotes: readonly CoursHoteTitre[], poly: ReadonlyMap<string, ChargeCours>, lus: TitresSemblables): Correspondance[] {
  const parCode = new Map(hotes.map((h) => [h.code, h]));
  return Object.entries(lus.paires[universite] ?? {}).flatMap(([code, { titre, sigles }]) => {
    const h = parCode.get(code);
    if (!h || h.titre !== titre) return [];
    const absente = h.decrit ? 'du cours de Poly' : 'de ce cours';
    return sigles
      .filter((s) => poly.has(s))
      .map((s) =>
        paireDeTitres(s, code, poly.get(s)!, h.charge, {
          jugement: 'faible',
          raison: `Comparé avec le titre seulement : la description ${absente} n’est pas disponible.`,
          relueLe: lus.relueLe,
        }),
      );
  });
}

/**
 * Un cours de Poly sans description reprend les paires du cours décrit de même titre : ses équivalents (sinon son
 * meilleur cours faible) deviennent « faible », et son cours le plus proche le reste.
 */
export function pairesReprises(correspondances: readonly Correspondance[], poly: ReadonlyMap<string, ChargeCours>, lus: TitresSemblables): Correspondance[] {
  return Object.entries(lus.sansDescription).flatMap(([sigle, decrit]) => {
    const charge = poly.get(sigle);
    if (!charge) return [];
    const siennes = correspondances.filter((c) => c.sigle === decrit && c.relecture !== null).sort(comparerPaires);
    const bonnes = siennes.filter((c) => placeDe(c) === 'equivalente');
    const retenues = bonnes.length > 0 ? bonnes : siennes.filter((c) => placeDe(c) === 'a-part').slice(0, 1);
    const reprendre = (c: Correspondance, jugement: 'faible' | 'pas-equivalent', suite: string): Correspondance => ({
      ...paireDeTitres(sigle, c.coursHote, charge, c.hote, {
        jugement,
        raison: `Comparé avec le titre seulement : la description de ${sigle} n’est pas disponible. ${suite}`,
        relueLe: lus.relueLe,
      }),
      ...(c.horsListe && { horsListe: c.horsListe }),
      ...(jugement === 'pas-equivalent' && { plusProche: true as const }),
    });
    if (retenues.length > 0) return retenues.map((c) => reprendre(c, 'faible', `${decrit}, du même sujet, ressemble à ce cours.`));
    return siennes.filter((c) => c.plusProche).map((c) => reprendre(c, 'pas-equivalent', `C’est le cours le plus proche de ${decrit}, du même sujet.`));
  });
}
