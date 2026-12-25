import { placeDe, type Correspondance } from '../../../shared/mvp/index.js';
import { cosine } from '../../criterion/content.js';
import type { Embedder } from '../../criterion/embedder.js';
import type { CoursPolyCompare } from '../poly/notions.js';
import { avecMemoire, type CoursHoteCompare } from './correspondances.js';

/** Ressemblance d'ensemble entre un cours de Poly et un cours de l'université, de 0 à 1. */
export type Proximite = (sigle: string, coursHote: string) => number;

/**
 * Compare la description entière du cours d'accueil à la liste des notions du cours de Poly. Sert à choisir quel cours
 * montrer quand aucun n'est équivalent, jamais à dire qu'il l'est.
 */
export async function proximites(poly: readonly CoursPolyCompare[], hotes: readonly CoursHoteCompare[], embedder: Embedder): Promise<Proximite> {
  const { embed } = avecMemoire(embedder);
  const cours = await embed(poly.map((p) => p.notions.map((n) => n.en).join(', ')), 'passage');
  const descriptions = await embed(hotes.map((h) => (h.calcul ?? h).description), 'passage');
  const dePoly = new Map(poly.map((p, i) => [p.sigle, cours[i]]));
  const dHote = new Map(hotes.map((h, i) => [h.id, descriptions[i]]));
  return (sigle, coursHote) => cosine(dePoly.get(sigle)!, dHote.get(coursHote)!);
}

/**
 * Marque, pour chaque cours de Poly sans équivalent même faible dans l'université, le cours qui lui ressemble le plus.
 * Il n'est marqué que s'il a été relu : sinon, on ne sait pas encore qu'il n'est pas équivalent.
 */
export function marquerPlusProches(correspondances: readonly Correspondance[], proximite: Proximite): Correspondance[] {
  const pourvus = new Set(correspondances.filter((c) => c.relecture !== null && placeDe(c) !== 'ecartee').map((c) => c.sigle));
  const proches = new Map<string, { c: Correspondance; valeur: number }>();
  for (const c of correspondances) {
    if (pourvus.has(c.sigle)) continue;
    const valeur = proximite(c.sigle, c.coursHote);
    const p = proches.get(c.sigle);
    // Deux cours publiés avec la même description sont à égalité : celui qui a été relu passe devant.
    if (!p || valeur > p.valeur || (valeur === p.valeur && !p.c.relecture && c.relecture)) proches.set(c.sigle, { c, valeur });
  }
  return correspondances.map((c) => (c.relecture !== null && proches.get(c.sigle)?.c === c ? { ...c, plusProche: true } : c));
}
