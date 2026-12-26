/**
 * La charge de travail, vérifiée à part du contenu : une grande ressemblance ne rachète pas un cours trop léger. Deux
 * systèmes de crédits ne se comparent que par une règle publiée ; sans elle, on dit « non comparable », jamais « conforme ».
 */
import { ECTS_PAR_CREDIT, PAYS_ECTS, REGLES_CONTRAT, TOLERANCE_ECTS, type ChargeCours, type Source } from '../../shared/mvp/index.js';
import { explainWorkload, hostContactHours, type WorkloadExplanation } from '../../shared/workload.js';

export type SystemeCredits =
  | { type: 'ects' }
  /** Heures de classe par session pour un crédit, publiées par l'université. */
  | { type: 'heures'; parCredit: number; source: Source }
  | { type: 'inconnu' };

export interface Charge {
  etat: 'conforme' | 'plus-legere' | 'plus-lourde' | 'inconnue' | 'non-comparable';
  /** Le calcul, présent si les deux charges sont connues. */
  calcul: WorkloadExplanation | null;
  /** La règle appliquée, ou ce qui manque pour en appliquer une. */
  regle: string;
  source: Source | null;
}

/** Les systèmes de crédits connus, par université : l'ECTS en Europe, et ce que `data/universities.json` a sourcé ailleurs. */
export function lireSystemes(universites: readonly { id: string; contactHoursPerCredit?: number | null; provenance?: Record<string, { url: string; retrievedAt: string }> }[]): (universite: string) => SystemeCredits {
  const connus = new Map(
    universites.flatMap((u): [string, SystemeCredits][] => {
      const p = u.provenance?.contactHoursPerCredit;
      return u.contactHoursPerCredit && p ? [[u.id, { type: 'heures', parCredit: u.contactHoursPerCredit, source: { url: p.url, consulteLe: p.retrievedAt } }]] : [];
    }),
  );
  return (id) => connus.get(id) ?? (PAYS_ECTS.has(id.slice(-2).toUpperCase()) ? { type: 'ects' } : { type: 'inconnu' });
}

const ETATS = { conforme: 'conforme', trop_legere: 'plus-legere', trop_lourde: 'plus-lourde', inconnue: 'inconnue' } as const;

/** `semaines` : durée d'un trimestre de Poly (`polyWeeks` du critère). */
export function comparerCharge(poly: ChargeCours, hote: ChargeCours, systeme: SystemeCredits, semaines: number): Charge {
  if (systeme.type === 'inconnu') {
    return { etat: 'non-comparable', calcul: null, regle: 'Aucune règle publiée ne dit combien vaut un crédit de cette université.', source: null };
  }
  if (systeme.type === 'ects') {
    const regle = `Règle de Poly : ${ECTS_PAR_CREDIT} ECTS par crédit, à ${TOLERANCE_ECTS * 100} % près, sur l’ensemble des cours de l’échange. Un cours plus léger peut donc être compensé par un autre.`;
    if (poly.credits === null) return { etat: 'inconnue', calcul: null, regle, source: REGLES_CONTRAT.ects.source };
    const calcul = explainWorkload({ system: 'ECTS', hostEcts: hote.credits, polyCredits: poly.credits }, TOLERANCE_ECTS);
    return { etat: ETATS[calcul.status], calcul, regle, source: REGLES_CONTRAT.ects.source };
  }
  const regle = `Heures de classe : ${systeme.parCredit} h par crédit là-bas ; à Poly, le triplet horaire sur ${semaines} semaines.`;
  const triplet = poly.heures?.split('-').map(Number);
  if (triplet?.length !== 3 || triplet.some(Number.isNaN)) return { etat: 'inconnue', calcul: null, regle, source: systeme.source };
  const calcul = explainWorkload(
    {
      system: 'local',
      hostContactHours: hostContactHours({ contactHours: null, credits: hote.credits }, systeme.parCredit),
      polyTriplet: triplet as [number, number, number],
      polyWeeks: semaines,
    },
    TOLERANCE_ECTS,
  );
  return { etat: ETATS[calcul.status], calcul, regle, source: systeme.source };
}
