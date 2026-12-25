import type { Level, Notion, Workload } from '../../shared/types.js';
import { checkWorkload, round3 } from '../../shared/workload.js';
import { scoreNotions } from './content.js';
import type { Embedder } from './embedder.js';
import { contentBand, contentScore, levelFor } from './levels.js';
import type { LoadedCriterion } from './loadCriterion.js';
import { splitPassages } from './passages.js';

export type Jugement = Level | 'pas_equivalent';
const JUGEMENTS: Jugement[] = ['elevee', 'moyenne', 'faible', 'pas_equivalent'];

/** Une paire des échantillons de calibration (data/calibration/sample*.json). */
export interface PaireJugee {
  pairId: string;
  polyCourse: { sigle: string; credits: number; weeklyHours: { lecture: number; lab: number; personal: number } };
  hostCourse: { title: string; description: string; outline: string | null; credits: number | null };
  workload: { creditSystem: string; polyWeeks: number; hostContactHours: number | null };
}

function charge(p: PaireJugee, tolerance: number): Workload {
  if (p.workload.creditSystem === 'ECTS') {
    return checkWorkload({ system: 'ECTS', hostEcts: p.hostCourse.credits, polyCredits: p.polyCourse.credits }, tolerance);
  }
  const { lecture, lab, personal } = p.polyCourse.weeklyHours;
  const { hostContactHours, polyWeeks } = p.workload;
  return checkWorkload({ system: 'local', hostContactHours, polyTriplet: [lecture, lab, personal], polyWeeks }, tolerance);
}

export interface ResultatPaire {
  pairId: string;
  pourcentage: number;
  calcule: Jugement;
}

/** Ce que donne une version du critère sur les paires jugées. */
export async function evaluer(critere: LoadedCriterion, paires: readonly PaireJugee[], embedder: Embedder): Promise<ResultatPaire[]> {
  const { params } = critere;
  const resultat: ResultatPaire[] = [];
  for (const p of paires) {
    const notions: Notion[] = critere.notions[p.polyCourse.sigle];
    const notionVecs = await embedder.embed(notions.map((n) => n.en), 'notion');
    const passageVecs = await embedder.embed(splitPassages(p.hostCourse), 'passage');
    const { found } = scoreNotions(notions, notionVecs, passageVecs, params.detectThreshold, params.nearSynonyms);
    const bande = contentBand(contentScore(found.length, notions.length), params.bandHigh, params.bandLow);
    resultat.push({
      pairId: p.pairId,
      pourcentage: (found.length / notions.length) * 100,
      calcule: levelFor(bande, charge(p, params.workloadTolerance)) ?? 'pas_equivalent',
    });
  }
  return resultat;
}

/** Part des paires où le critère et le juge disent la même chose, et kappa de Cohen (accord corrigé du hasard). */
export function accord(paires: readonly { calcule: Jugement; juge: Jugement }[]): { accord: number; kappa: number } {
  const n = paires.length;
  if (n === 0) return { accord: 0, kappa: 0 };
  const part = (f: (p: { calcule: Jugement; juge: Jugement }) => boolean): number => paires.filter(f).length / n;
  const observe = part((p) => p.calcule === p.juge);
  const hasard = JUGEMENTS.reduce((s, j) => s + part((p) => p.calcule === j) * part((p) => p.juge === j), 0);
  return { accord: round3(observe), kappa: hasard >= 1 ? 0 : round3((observe - hasard) / (1 - hasard)) };
}
