import {
  LIBELLES_NON_COMPARE,
  SEUIL_A_PART,
  SEUIL_CORRESPONDANCE,
  type Correspondance,
  type RaisonNonCompare,
} from '../../../shared/mvp/index.js';
import type { CriterionParams } from '../../criterion/loadCriterion.js';
import type { CoursPolyCompare } from '../poly/notions.js';
import { repartition, type Comparables, type FermetureCyclesSup } from './correspondances.js';

export interface ResumeUniversite extends Comparables {
  universite: string;
  total: number;
  correspondances: Correspondance[];
}

/** Résumé versionné du calcul (data/mvp/correspondances-LOG.md) : cours comparés et répartition des % par université. */
export function rapportCorrespondances(
  resumes: readonly ResumeUniversite[],
  poly: readonly CoursPolyCompare[],
  auChoix: readonly CoursPolyCompare[],
  sansNotions: readonly string[],
  nonCompares: readonly { sigle: string; raison: RaisonNonCompare }[],
  fermetures: readonly FermetureCyclesSup[],
  critere: CriterionParams,
): string {
  const l: string[] = [];
  l.push('# Correspondances LOG — résumé du calcul');
  l.push('');
  const strict = critere.nearSynonyms;
  l.push(`Produit par \`npm run donnees\`. Méthode M, critère ${critere.version} gelé (modèle local all-MiniLM-L6-v2, notion couverte si`);
  l.push(`cosinus ≥ ${critere.detectThreshold}${strict ? `, ou ≥ ${strict.threshold} si une autre notion du cours lui ressemble à ${strict.similarity} ou plus` : ''}). % = notions couvertes ÷ notions du cours de Poly. Paires gardées : ≥ ${SEUIL_A_PART} % ; affichées en`);
  l.push(`premier au-dessus de ${SEUIL_CORRESPONDANCE} %. Une estimation calculée, jamais une équivalence officielle.`);
  l.push('');
  l.push(`- Cours de grille comparés : ${poly.length} (${poly.map((p) => p.sigle).join(', ')}).`);
  l.push(`- Cours au choix comparés en plus (listes de la page du programme) : ${auChoix.length} (${auChoix.map((p) => p.sigle).join(', ')}).`);
  l.push(`- Cours de grille sans notions (non comparés) : ${sansNotions.length} — voir data/preuves/notions-cours-poly.md.`);
  if (nonCompares.length > 0) {
    l.push(`- Cours de grille jamais comparés : ${nonCompares.map((n) => `${n.sigle} (${LIBELLES_NON_COMPARE[n.raison].toLowerCase()})`).join(', ')}.`);
  }
  for (const f of fermetures) {
    l.push(`- ${f.universite} : cours de cycles supérieurs non comparés — MoveOn : « ${f.citation} » (${f.source.url}, ${f.source.consulteLe}).`);
  }
  l.push('');
  l.push(`| Université | Cours publiés | Comparés | Sans description (non comparés) | En coréen seulement (non comparés) | Cycles sup. exclus | Paires > ${SEUIL_CORRESPONDANCE} % | Paires ${SEUIL_A_PART}–${SEUIL_CORRESPONDANCE} % |`);
  l.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const r of resumes) {
    const hautes = r.correspondances.filter((c) => c.pourcentage > SEUIL_CORRESPONDANCE).length;
    l.push(`| ${r.universite} | ${r.total} | ${r.cours.length} | ${r.sansDescription} | ${r.coreenSeulement} | ${r.cyclesSuperieursExclus} | ${hautes} | ${r.correspondances.length - hautes} |`);
  }
  l.push('');
  l.push('## Relecture à l’aveugle');
  l.push('');
  l.push('| Université | Équivalence élevée | Moyenne | Faible | Écartées | Non relues |');
  l.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const r of resumes) {
    const n = (j: string | null): number => r.correspondances.filter((c) => (c.relecture?.jugement ?? null) === j).length;
    l.push(`| ${r.universite} | ${n('elevee')} | ${n('moyenne')} | ${n('faible')} | ${n('pas-equivalent')} | ${n(null)} |`);
  }
  l.push('');
  l.push('## Répartition des % (paires gardées)');
  l.push('');
  const tranches = Object.keys(repartition([]));
  l.push(`| Université | ${tranches.map((t) => `${t} %`).join(' | ')} |`);
  l.push(`| --- | ${tranches.map(() => '---:').join(' | ')} |`);
  for (const r of resumes) {
    const t = repartition(r.correspondances);
    l.push(`| ${r.universite} | ${tranches.map((k) => t[k]).join(' | ')} |`);
  }
  l.push('');
  l.push('## Meilleur % par cours');
  l.push('');
  l.push(`| Sigle | ${resumes.map((r) => r.universite).join(' | ')} |`);
  l.push(`| --- | ${resumes.map(() => '---:').join(' | ')} |`);
  for (const p of [...poly, ...auChoix]) {
    const meilleurs = resumes.map((r) => {
      const m = Math.max(0, ...r.correspondances.filter((c) => c.sigle === p.sigle).map((c) => c.pourcentage));
      return m === 0 ? '—' : `${Math.round(m)}`;
    });
    l.push(`| ${p.sigle} | ${meilleurs.join(' | ')} |`);
  }
  l.push('');
  return l.join('\n');
}
