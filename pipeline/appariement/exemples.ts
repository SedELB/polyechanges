/**
 * Les paires lues par les juges, prêtes pour apprendre et mesurer. Une paire dont une description a changé depuis sa
 * lecture n'y est plus : son avis porte sur un autre texte.
 */
import type { JugementRelecture } from '../../shared/mvp/index.js';
import { empreintePaire, type FichierRelecture } from '../mvp/partenaires/relecture.js';
import type { CoursPage } from '../mvp/poly/pageCours.js';
import type { CoursLu } from './corpus.js';

/** Gain d'un avis, du plus sévère au meilleur. */
export const GAIN: Record<JugementRelecture, number> = { 'pas-equivalent': 0, faible: 1, moyenne: 2, elevee: 3 };

export interface Exemple {
  /** Rang du cours de Poly et du cours d'accueil. */
  p: number;
  h: number;
  /** Un ou deux avis, dans l'ordre de lecture. */
  avis: number[];
  /** L'avis retenu : le plus sévère. */
  gain: number;
  /** 1 : équivalence élevée ou moyenne. C'est ce que le moteur apprend à prévoir. */
  bonne: number;
  temoin: boolean;
}

export function exemples(relecture: FichierRelecture, sigles: readonly string[], hotes: readonly CoursLu[], page: ReadonlyMap<string, Pick<CoursPage, 'description'>>): { lus: Exemple[]; perdus: number } {
  const rangPoly = new Map(sigles.map((s, i) => [s, i]));
  const rangHote = new Map(hotes.map((h, i) => [`${h.universite}|${h.id}`, i]));
  const lus = relecture.paires.flatMap((x): Exemple[] => {
    const p = rangPoly.get(x.sigle);
    const h = rangHote.get(`${x.universite}|${x.coursHote}`);
    if (p === undefined || h === undefined) return [];
    if (empreintePaire({ poly: page.get(x.sigle)!.description, hote: hotes[h].publie }) !== x.empreinte) return [];
    const avis = x.avis.map((a) => GAIN[a.jugement]);
    const gain = Math.min(...avis);
    return [{ p, h, avis, gain, bonne: Number(gain >= GAIN.moyenne), temoin: x.temoin }];
  });
  return { lus, perdus: relecture.paires.length - lus.length };
}
