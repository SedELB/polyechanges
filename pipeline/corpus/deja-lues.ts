/**
 * Les cours que le site connaît déjà (`data/mvp/cours-hotes/<universite>.json`), avec leur source : ils complètent la
 * lecture des pages et des guides, et sont tout ce qu'on a quand le site de l'université ne se lit pas.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import { complet, Contenus } from './assembler.js';
import { langueEurope, languesDuPays, titreEnAnglais } from './langue-europe.js';
import type { Cours, Langue } from './modele.js';
import { socle } from './page.js';

export const DOSSIER_SITE = process.env['CORPUS_SITE'] ?? 'data/mvp/cours-hotes';
const nu = (code: string): string => code.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Ajoute les cours absents de la lecture, et la description du site quand la lecture n’en a pas. */
export function completerDuSite(universite: string, cours: readonly Cours[], dossier = DOSSIER_SITE): Cours[] {
  const chemin = join(dossier, `${universite}.json`);
  if (!existsSync(chemin)) return [...cours];
  const parCode = new Map<string, Cours[]>();
  // Plus d'une langue : une université européenne, dont les textes se reconnaissent à leurs petits mots.
  const europe = languesDuPays(universite);
  // Le site peut encore porter l'ancien code d'un cours renuméroté (KAIST).
  for (const c of cours) for (const code of new Set([c.code, c.codeAncien ?? c.code, c.cle].map(nu))) parCode.set(code, [...(parCode.get(code) ?? []), c]);
  const nouveaux = lireCollecte(chemin).cours.flatMap((c) => {
    const d = c.description;
    const lus = parCode.get(nu(c.code));
    if (lus?.length === 1) lus[0]!.credits ??= c.credits;
    // Déjà lu avec un texte : la version de l'université, plus complète, suffit.
    if (lus?.some((x) => x.textes.some((t) => t.nature === 'description' || t.nature === 'objectifs' || t.nature === 'horaire'))) return [];
    const contenus = new Contenus([], universite.endsWith('-jp') ? 'ja' : 'zh');
    if (d?.texte) contenus.texte('description', d.texte, { session: null, source: d.source.url, consulteLe: d.source.consulteLe }, d.langue === 'autre' ? undefined : (d.langue as Langue));
    if (d?.plan) contenus.horaire(d.plan, { session: null, source: d.source.url, consulteLe: d.source.consulteLe });
    const langues = c.langues?.length ? [...c.langues] : null;
    if (europe.length > 1) for (const t of [...contenus.textes, ...contenus.semaines]) if ('langue' in t) t.langue = langueEurope(t.texte, 'en', europe);
    if (lus) {
      if (langues) for (const l of lus) l.langues ??= langues;
      // Un même code sert parfois à plusieurs sujets : la description du site ne va qu'à un cours sans ambiguïté.
      if (lus.length === 1) {
        lus[0]!.textes.push(...contenus.textes);
        lus[0]!.semaines.push(...contenus.semaines);
      }
      return [];
    }
    const enAnglais = europe.length > 1 ? (europe.includes('fr') ? titreEnAnglais(c.titre, langues?.includes('en') ?? true) : langueEurope(c.titre, 'en', europe) === 'en') : /[A-Za-z]{3}/.test(c.titre) && !/[\p{Script=Han}\p{Script=Hangul}\p{Script=Thai}]/u.test(c.titre);
    return [complet(
      socle({ universite, cle: c.code, code: c.code, titreEn: enAnglais ? c.titre : null, titreOriginal: enAnglais ? null : c.titre, niveau: c.niveau ?? 'premier-cycle', credits: c.credits, source: c.source.url, consulteLe: c.source.consulteLe, langues }),
      contenus,
    )];
  });
  return [...cours, ...nouveaux];
}
