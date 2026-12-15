import { cleExigences, lireExigences, lireExigencesPage } from './exigences.js';
import type { CoursPage } from './pageCours.js';
import { ecartsDeTotaux, heuresContrat, type Transcription } from './transcription.js';

/** Un écart entre une grille transcrite et la page officielle des cours (ou dans la grille elle-même). */
export interface Ecart {
  cohorte: string;
  concentration: string;
  sigle: string;
  champ: 'PRE' | 'CO' | 'crédits' | 'heures' | 'absent de la page' | 'total du trimestre';
  grille: string;
  page: string;
}

const affiche = (cles: string[]): string => (cles.length === 0 ? '(aucun)' : cles.join(' et '));

/** « .5-0-2.5 » et « 0.5-0-2.5 » sont le même triplet. */
const triplet = (h: string | null): string | null => (h === null ? null : h.replace(/(^|-)\./g, '$10.'));

/**
 * Compare chaque cours d'une grille transcrite à la page officielle : PRE, CO, crédits et heures. La page décrit
 * l'offre actuelle (2026-2027) ; une grille d'une cohorte plus ancienne peut donc différer : l'écart est noté, la
 * grille n'est pas corrigée. Vérifie aussi que les crédits de chaque trimestre donnent le total de l'en-tête.
 */
export function controlerGrille(t: Transcription, page: Map<string, CoursPage>): Ecart[] {
  const ecarts: Ecart[] = [];
  const ecart = (sigle: string, champ: Ecart['champ'], grille: string, officiel: string): void => {
    ecarts.push({ cohorte: t.cohorte, concentration: t.concentration, sigle, champ, grille, page: officiel });
  };
  // Un cours repris d'une autre grille (`origine`) est contrôlé avec celle-ci : pas de doublon d'écarts.
  for (const c of t.cours.filter((x) => x.origine === undefined)) {
    const p = page.get(c.sigle);
    if (!p) {
      ecart(c.sigle, 'absent de la page', c.titre, '(cours absent de la page du programme)');
      continue;
    }
    for (const [champ, grille, officiel] of [
      ['PRE', c.pre, p.prealables],
      ['CO', c.co, p.corequis],
    ] as const) {
      const g = cleExigences(lireExigences(grille));
      const lu = lireExigencesPage(officiel);
      const o = cleExigences(lu.exigences);
      if (lu.nonLu.length > 0 || g.join('|') !== o.join('|')) {
        ecart(c.sigle, champ, affiche(g), officiel === '' ? '(vide)' : officiel);
      }
    }
    // La page laisse le nombre de crédits vide pour les activités sans crédit : rien à comparer.
    if (p.credits !== null && p.credits !== c.credits) ecart(c.sigle, 'crédits', String(c.credits ?? '(non publié)'), String(p.credits));
    if (triplet(heuresContrat(c.heures)) !== triplet(p.heures)) {
      ecart(c.sigle, 'heures', c.heures ?? '(aucun)', p.heures ?? '(aucun)');
    }
  }
  for (const e of ecartsDeTotaux(t)) {
    ecart(e.colonne, 'total du trimestre', `somme ${e.somme} cr.`, `en-tête ${e.entete} cr.`);
  }
  return ecarts;
}

/** Rapport Markdown versionné des contrôles de toutes les grilles. */
export function rapportControle(
  ecarts: Ecart[],
  grilles: { cohorte: string; concentration: string; cours: number }[],
  page: { url: string; consulteLe: string },
): string {
  const lignes = [
    '# Contrôle des grilles LOG transcrites',
    '',
    `Produit par \`npm run donnees\`. Chaque grille est ${'transcrite de l’image du PDF'} (data/mvp/transcriptions/), puis`,
    `chaque cours est comparé à la page officielle des cours (${page.url}, enregistrée le ${page.consulteLe}) :`,
    'PRE, CO, crédits et heures. La page décrit l’offre 2026-2027 : un écart sur une cohorte plus ancienne est attendu',
    'et n’est pas corrigé ; la grille fait foi pour sa cohorte. « total du trimestre » : la somme des crédits de la',
    'colonne (cours et sections) ne donne pas le total de l’en-tête. Un cours qu’une grille reprend d’une autre (elle y',
    'renvoie : « consulter le cheminement de la filière classique ») est contrôlé une seule fois, dans sa grille d’origine.',
    '',
    '## Grilles contrôlées',
    '',
    '| Cohorte | Concentration | Cours | Écarts |',
    '| --- | --- | --- | --- |',
  ];
  for (const g of grilles) {
    const n = ecarts.filter((e) => e.cohorte === g.cohorte && e.concentration === g.concentration).length;
    lignes.push(`| ${g.cohorte} | ${g.concentration} | ${g.cours} | ${n} |`);
  }
  lignes.push('', '## Écarts', '', '| Cohorte | Concentration | Cours | Champ | Grille | Page officielle |', '| --- | --- | --- | --- | --- | --- |');
  for (const e of ecarts) {
    lignes.push(`| ${e.cohorte} | ${e.concentration} | ${e.sigle} | ${e.champ} | ${e.grille} | ${e.page.replace(/\|/g, '\\|')} |`);
  }
  if (ecarts.length === 0) lignes.push('| — | — | — | — | — | — |');
  return `${lignes.join('\n')}\n`;
}
