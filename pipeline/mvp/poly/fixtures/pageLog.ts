import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as cheerio from 'cheerio';
import { DOSSIER_TRANSCRIPTIONS, NOTIONS_AJOUTEES, PAGE_LOG } from '../../config.js';
import { type CoursPage, lirePageCours } from '../pageCours.js';

/**
 * Page du programme LOG pour les tests. La vraie page (`data/manual/poly/`, 680 Ko) n'est pas versionnée : les tests
 * lisent un extrait, les cours des grilles et ceux dont les notions sont écrites ici, tels que publiés. Quand la vraie page est là, `pageCours.test.ts` vérifie que
 * l'extrait en est encore la copie ; `npx vitest run --project pipeline pageCours -u` le régénère.
 */
export const EXTRAIT_PAGE_LOG = 'pipeline/mvp/poly/fixtures/programme-LOG-cours.html';

/** La vraie page enregistrée, ou `null` dans un clone neuf. */
export const vraiePageLog = (): string | null => (existsSync(PAGE_LOG.fichier) ? readFileSync(PAGE_LOG.fichier, 'utf8') : null);

/** Les cours de l'extrait versionné. */
export const coursPageLog = (): Map<string, CoursPage> => lirePageCours(readFileSync(EXTRAIT_PAGE_LOG, 'utf8'), PAGE_LOG.url);

/** Sigles de tous les cours des grilles transcrites et des notions ajoutées. */
function siglesUtiles(): Set<string> {
  const sigles = new Set(Object.keys((JSON.parse(readFileSync(NOTIONS_AJOUTEES, 'utf8')) as { cours: object }).cours));
  for (const fichier of readdirSync(DOSSIER_TRANSCRIPTIONS, { recursive: true, encoding: 'utf8' })) {
    if (!fichier.endsWith('.json')) continue;
    const { cours } = JSON.parse(readFileSync(join(DOSSIER_TRANSCRIPTIONS, fichier), 'utf8')) as { cours: { sigle: string }[] };
    for (const c of cours) sigles.add(c.sigle);
  }
  return sigles;
}

/**
 * Garde la ligne et la fiche de chaque cours utile, réduites à ce que `lirePageCours` lit : ni bulles d'aide, ni
 * horaire, ni nom des responsables.
 */
export function extrairePageLog(html: string): string {
  const $ = cheerio.load(html);
  $('.tooltiptext, td.note, td.trimestre, td.periode').remove();
  $('tr.contenu .details > div').each((_, el) => {
    const intitule = $(el).children('strong').first().text();
    if ($(el).find('.triplet').length === 0 && !/^\s*(Préalable|Corequis)/i.test(intitule)) $(el).remove();
  });
  const attendus = siglesUtiles();
  const lignes: string[] = [];
  $('tr.titre').each((_, el) => {
    const ligne = $(el);
    const sigle = ligne.children('td.sigle').first().clone().children().remove().end().text().trim();
    const fiche = ligne.next('tr.contenu');
    if (fiche.length === 0 || !attendus.delete(sigle)) return;
    lignes.push(`${$.html(ligne)}\n${$.html(fiche)}`);
  });
  const tableau = lignes.join('\n').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n');
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Extrait : cours des grilles LOG</title></head><body>
<!-- Extrait de ${PAGE_LOG.url}, page enregistrée le ${PAGE_LOG.consulteLe}. Fichier généré : voir pageLog.ts. -->
<table><tbody>
${tableau}
</tbody></table>
</body></html>
`;
}
