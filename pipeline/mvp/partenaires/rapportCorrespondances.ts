import { SEUIL_A_PART, SEUIL_CORRESPONDANCE, type Correspondance } from '../../../shared/mvp/index.js';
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
  sansNotions: readonly string[],
  fermetures: readonly FermetureCyclesSup[],
  seuil: number,
): string {
  const l: string[] = [];
  l.push('# Correspondances LOG — résumé du calcul');
  l.push('');
  l.push(`Produit par \`npm run donnees\`. Méthode M, critère v1 gelé (modèle local all-MiniLM-L6-v2, notion couverte si`);
  l.push(`cosinus ≥ ${seuil}). % = notions couvertes ÷ notions du cours de Poly. Paires gardées : ≥ ${SEUIL_A_PART} % ; affichées en`);
  l.push(`premier au-dessus de ${SEUIL_CORRESPONDANCE} %. Une estimation calculée, jamais une équivalence officielle.`);
  l.push('');
  l.push(`- Cours de grille comparés : ${poly.length} (${poly.map((p) => p.sigle).join(', ')}).`);
  l.push(`- Cours de grille sans notions (non comparés) : ${sansNotions.length} — voir data/preuves/notions-cours-poly.md.`);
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
  l.push('## Meilleur % par cours de grille');
  l.push('');
  l.push(`| Sigle | ${resumes.map((r) => r.universite).join(' | ')} |`);
  l.push(`| --- | ${resumes.map(() => '---:').join(' | ')} |`);
  for (const p of poly) {
    const meilleurs = resumes.map((r) => {
      const m = Math.max(0, ...r.correspondances.filter((c) => c.sigle === p.sigle).map((c) => c.pourcentage));
      return m === 0 ? '—' : `${Math.round(m)}`;
    });
    l.push(`| ${p.sigle} | ${meilleurs.join(' | ')} |`);
  }
  l.push('');
  return l.join('\n');
}
