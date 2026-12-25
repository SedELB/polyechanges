import {
  LIBELLES_NON_COMPARE,
  placeDe,
  SEUIL_PUBLICATION,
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
  l.push(`cosinus ≥ ${critere.detectThreshold}${strict ? `, ou ≥ ${strict.threshold} si une autre notion du cours lui ressemble à ${strict.similarity} ou plus` : ''}). % = notions couvertes ÷ notions du cours de Poly.`);
  l.push(`Paires publiées : ≥ ${SEUIL_PUBLICATION} %, ou jugées d'équivalence élevée, moyenne ou faible par la relecture. L'avis de la relecture décide de`);
  l.push(`l'ordre à l'écran, pas le %. Quand une université n'a rien pour un cours, même faible, son cours le plus proche est publié`);
  l.push(`aussi, s'il a été relu : « Équivalence très faible ». Une estimation, jamais une équivalence officielle.`);
  l.push(`Quand une des deux descriptions n'est pas publiée, seuls les titres sont comparés (data/mvp/titres-semblables.json) : « Équivalence faible », jamais plus.`);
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
  l.push(`| Université | Cours publiés | Comparés | Sans description (non comparés) | En coréen seulement (non comparés) | En chinois seulement (non comparés) | Cycles sup. exclus | Équivalences proposées | Autres paires publiées |`);
  l.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const r of resumes) {
    const proposees = r.correspondances.filter((c) => placeDe(c) === 'equivalente').length;
    l.push(`| ${r.universite} | ${r.total} | ${r.cours.length} | ${r.sansDescription} | ${r.coreenSeulement} | ${r.chinoisSeulement} | ${r.cyclesSuperieursExclus} | ${proposees} | ${r.correspondances.length - proposees} |`);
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
  l.push('## Répartition des % (paires publiées)');
  l.push('');
  const tranches = Object.keys(repartition([]));
  l.push(`| Université | ${tranches.map((t) => `${t} %`).join(' | ')} |`);
  l.push(`| --- | ${tranches.map(() => '---:').join(' | ')} |`);
  for (const r of resumes) {
    const t = repartition(r.correspondances);
    l.push(`| ${r.universite} | ${tranches.map((k) => t[k]).join(' | ')} |`);
  }
  l.push('');
  l.push('## Équivalences proposées par cours');
  l.push('');
  l.push('Nombre de cours d’accueil jugés d’équivalence élevée ou moyenne.');
  l.push('');
  l.push(`| Sigle | ${resumes.map((r) => r.universite).join(' | ')} |`);
  l.push(`| --- | ${resumes.map(() => '---:').join(' | ')} |`);
  for (const p of [...poly, ...auChoix]) {
    const nombres = resumes.map((r) => r.correspondances.filter((c) => c.sigle === p.sigle && placeDe(c) === 'equivalente').length || '—');
    l.push(`| ${p.sigle} | ${nombres.join(' | ')} |`);
  }
  l.push('');
  return l.join('\n');
}
