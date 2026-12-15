import type { CollecteHotes } from './coursHotes.js';

/** Une page officielle lue pour y chercher des descriptions. */
export interface PageLue {
  universite: string;
  url: string;
  consulteLe: string | null;
  sha256: string | null;
  /** Descriptions lues sur la page (pour une fiche de cours POSTECH : 1 ou 0). */
  lues: number;
  erreur: string | null;
}

const NIVEAU = { 'premier-cycle': 'premier cycle', 'cycles-superieurs': 'cycles supérieurs' } as const;

/**
 * Preuve (data/preuves/descriptions-cours-hotes.md) : pages officielles lues, par université, et cours dont aucune
 * de ces pages ne publie la description. Ces cours restent dans cours-hotes/ (lien `null`, « Description non
 * disponible ») et sont exclus du calcul des correspondances.
 */
export function rapportDescriptions(
  collectes: readonly CollecteHotes[],
  pages: readonly PageLue[],
  ficheCoreenne: Record<string, string>,
): string {
  const l: string[] = [];
  l.push('# Descriptions des cours des universités partenaires');
  l.push('');
  l.push('Produit par `npm run cours-hotes`. Règle du cahier (décision du 14 déc. 2026, n° 2) : chercher d’abord la');
  l.push('description de chaque cours sur les sites officiels (téléchargement poli : robots.txt, 4 s entre deux pages d’un');
  l.push('même hôte) ; un cours dont aucune page officielle ne publie la description garde `lienDescription: null`,');
  l.push('l’interface affiche « Description non disponible » et le cours est exclu du calcul (pas de comparaison sur le titre).');
  l.push('Une description n’est rattachée que par le code exact du cours, jamais par le titre.');
  l.push('');
  l.push('| Université | Cours | Avec description | Sans description |');
  l.push('| --- | ---: | ---: | ---: |');
  for (const c of collectes) {
    const n = c.cours.filter((x) => x.description).length;
    l.push(`| ${c.universite} | ${c.cours.length} | ${n} | ${c.cours.length - n} |`);
  }
  l.push('');
  l.push('## Où les descriptions ont été cherchées');
  l.push('');
  l.push('- **kaist-kr** : descriptions déjà dans la base (pages des cours de cs.kaist.ac.kr et ee.kaist.ac.kr, copies');
  l.push('  brutes dans data/raw/kaist-kr) ; aucune nouvelle page lue.');
  l.push('- **korea-kr** : les pages de cours des départements de génie électrique, de mathématiques et d’informatique');
  l.push('  ci-dessous. La page d’informatique ne publie que la liste des cours (sans description) ; sa version coréenne');
  l.push('  (cs.korea.edu/cs/under/computer_course.do) n’a pas répondu (délai dépassé, deux essais le 15 déc. 2026).');
  l.push('- **postech-kr** : la fiche de cours (« 강의계획서 », plms.postech.ac.kr/…/syllabusV.php) de la section listée de');
  l.push('  chaque cours ; sa section « 3. 강의목표 » (objectifs) est la description, « 8. 강의진도계획 » le plan. Une fiche');
  l.push('  sans objectifs compte comme sans description. Les coordonnées de l’enseignant ne sont pas lues.');
  l.push('- **snu-kr** : pages « Courses » du département d’informatique et « Curriculum » du département de génie');
  l.push('  électrique et informatique, puis catalogues PDF 2020 des départements (informatique, génie électrique,');
  l.push('  mathématiques, statistique ; premier cycle et cycles supérieurs).');
  for (const [code, raison] of Object.entries(ficheCoreenne)) {
    l.push(`  ${code} : description coréenne gardée (${raison}).`);
  }
  l.push('');
  l.push('## Pages officielles lues');
  l.push('');
  l.push('| Université | Page | Consultée le | sha256 | Descriptions lues |');
  l.push('| --- | --- | --- | --- | ---: |');
  const fiches = pages.filter((p) => p.url.includes('syllabusV.php'));
  for (const p of pages.filter((p) => !p.url.includes('syllabusV.php'))) {
    l.push(`| ${p.universite} | ${p.url} | ${p.consulteLe ?? '—'} | ${p.sha256?.slice(0, 12) ?? '—'} | ${p.erreur ? `échec : ${p.erreur}` : p.lues} |`);
  }
  if (fiches.length > 0) {
    const avec = fiches.filter((p) => p.lues > 0).length;
    const dates = fiches.map((p) => p.consulteLe).filter((d): d is string => d !== null).sort();
    l.push(`| postech-kr | ${fiches.length} fiches de cours (syllabusV.php?id=…) | ${dates[0] ?? '—'} → ${dates.at(-1) ?? '—'} | une par fiche | ${avec} |`);
  }
  l.push('');
  l.push('## Cours sans description');
  for (const c of collectes) {
    const sans = c.cours.filter((x) => !x.description);
    l.push('');
    l.push(`### ${c.universite} (${sans.length})`);
    l.push('');
    if (sans.length === 0) l.push('Aucun.');
    for (const x of sans) l.push(`- ${x.code} — ${x.titre}${x.niveau ? ` (${NIVEAU[x.niveau]})` : ''}`);
  }
  l.push('');
  return l.join('\n');
}
