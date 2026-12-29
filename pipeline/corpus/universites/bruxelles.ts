/** L'ULB publie ses programmes (code, langue, semestre et cycle de chaque cours) et une page par cours (contenu, objectifs, crédits). */
import type { Copies } from '../copies.js';
import { entre, etiquettes, ficheDeCours, lignesDe, nomsDe, rubriques, sansDoublon } from '../fiche.js';
import { languesDe } from '../langue-europe.js';
import type { Cours } from '../modele.js';
import { enLigne, nombre } from '../page.js';

const ULB = 'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be';
const ETIQUETTES = etiquettes({
  description: 'Course content', objectifs: 'Objectives (and/or specific learning outcomes)', prealables: 'Required and corequired courses|Required and Corequired knowledge and skills|Prerequisites and Corequisites',
  methode: 'Teaching methods and learning activities', manuels: 'References, bibliography, and recommended reading', evaluation: 'Evaluation|Method(s) of evaluation|Mark calculation method (including weighting of intermediary marks)',
  noms: 'Contact(s)|Course teacher(s)', rien: 'Programmes|Other information|Campus|Additional information|Course notes|Language(s) of evaluation|Cours co-requis|Contribution to the teaching profile',
});
export interface AuProgramme { langues: string[]; sessions: Set<string>; bac: boolean; maitrise: boolean }
/** Les cours de 2026-2027 de tous les programmes. Un cours absent de cette année n'est pas repris. */
export function coursDesProgrammes(copies: Copies): Map<string, AuProgramme> {
  const cours = new Map<string, AuProgramme>();
  for (const { cle, corps } of copies.toutes('liste/')) {
    const programme = /anet(?:=|%3D)([A-Z]{2})-/.exec(cle)?.[1];
    if (!programme) continue;
    const { html } = JSON.parse(corps.toString('utf8')) as { html: string };
    for (const m of html.matchAll(/prg-coursMnemonique">([^<]+)<\/div>\s*<div class="prg-coursLangue" id="langa2026b\w+">\s*<span>([^<]*)<\/span>\s*<\/div>\s*(?:<span class="prg-coursQuadrimestreCarte">([^<]*))?/g)) {
      const c = cours.get(m[1]!) ?? { langues: m[2]!.split('/').filter((l) => /^[a-z]{2}$/.test(l)), sessions: new Set<string>(), bac: false, maitrise: false };
      if (/first|academic year/.test(m[3] ?? '')) c.sessions.add('2026-3');
      if (/second|academic year/.test(m[3] ?? '')) c.sessions.add('2027-1');
      if (programme === 'BA') c.bac = true;
      else c.maitrise = true;
      cours.set(m[1]!, c);
    }
  }
  return cours;
}
export function lireBruxelles(copies: Copies): Cours[] {
  const programmes = coursDesProgrammes(copies);
  return sansDoublon(copies.toutes('page/').flatMap((c) => {
    const code = c.url.split('/').at(-1)!.toUpperCase();
    const p = programmes.get(code);
    const html = c.corps.toString('utf8');
    const titre = /<h1[^>]*>([^<]+)/.exec(html)?.[1];
    if (!p || !titre) return [];
    const langues = p.langues.length ? p.langues : languesDe(/Language\(s\) of instruction<\/h3>\s*<p>([^<]*)/.exec(html)?.[1]);
    const offres = [...p.sessions].sort().map((session) => ({ session, sections: 1, sectionsEnAnglais: langues.length ? Number(langues.includes('en')) : null }));
    return [ficheDeCours({
      universite: ULB, code, titreEn: enLigne(titre), departement: code.split('-')[0]!, credits: nombre(/ECTS credits<\/h3>\s*<p>\s*([\d.,]+)/.exec(html)?.[1]),
      niveau: p.bac === p.maitrise ? 'mixte' : p.bac ? 'premier-cycle' : 'cycles-superieurs', langues, offres,
    }, rubriques(lignesDe(entre(html, /<h2 class="paragraphe__titre--1"/, /<div id="redacteur-date-impression"/)), ETIQUETTES), c, langues.includes('en') ? 'en' : 'fr')];
  }));
}
export const professeursBruxelles = (copies: Copies): string[] => copies.toutes('page/').flatMap((c) => nomsDe(/Course teacher\(s\)<\/h3>([\s\S]*?)<\/div>/.exec(c.corps.toString('utf8'))?.[1]?.replace(/\((?:Coordinator|[^)]*)\)/gi, ' ')));
