import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { raisonNonCompare, type ChargeCours, type Grille, type RaisonNonCompare } from '../../../shared/mvp/index.js';
import type { CopieEnregistree } from '../config.js';
import type { CoursPage } from './pageCours.js';

/** Une notion d'un cours de Poly (le libellé anglais est celui que le critère compare). */
export interface NotionPoly {
  id: string;
  fr: string;
  en: string;
}

/** Un cours de grille prêt à comparer : ses notions et sa charge publiée. */
export interface CoursPolyCompare {
  sigle: string;
  notions: NotionPoly[];
  charge: ChargeCours;
}

const notion = z.object({ id: z.string().regex(/^[a-z0-9-]+$/), fr: z.string().min(1), en: z.string().min(1) });

const schemaAjoutees = z.object({
  methode: z.string().min(1),
  source: z.object({ url: z.string().url(), consulteLe: z.string(), sha256: z.string().regex(/^[0-9a-f]{64}$/) }),
  cours: z.record(z.string(), z.object({ description: z.string().min(1), notions: z.array(notion).min(8).max(12) })),
});

export type NotionsAjoutees = z.infer<typeof schemaAjoutees>;

/** Notions (méthode M) des cours de grille absents du critère v1 : data/mvp/notions-ajoutees.json. */
export function lireNotionsAjoutees(chemin: string): NotionsAjoutees {
  const f = schemaAjoutees.parse(JSON.parse(readFileSync(chemin, 'utf8')));
  for (const [sigle, c] of Object.entries(f.cours)) {
    const ids = c.notions.map((n) => n.id);
    if (new Set(ids).size !== ids.length) throw new Error(`${sigle} : identifiant de notion en double`);
  }
  return f;
}

/**
 * Cours des grilles (cases au choix exclues : ce sont des sections, pas des cours) avec leurs notions : celles du
 * critère gelé, sinon celles ajoutées. Un cours sans notions, ou absent de la page du programme, n'est pas comparé ;
 * ni un projet, un stage ou un cours exclu du contrat d'études (`raisonNonCompare`).
 */
export function coursDesGrilles(
  grilles: readonly Grille[],
  v1: Record<string, NotionPoly[]>,
  ajoutees: NotionsAjoutees,
  page: ReadonlyMap<string, CoursPage>,
): { poly: CoursPolyCompare[]; sansNotions: string[]; nonCompares: { sigle: string; raison: RaisonNonCompare }[] } {
  const cours = grilles.flatMap((g) => g.cours);
  const nonCompares: { sigle: string; raison: RaisonNonCompare }[] = [];
  const sigles = [...new Set(cours.map((c) => c.sigle))].sort().filter((sigle) => {
    const raison = cours.filter((c) => c.sigle === sigle).map(raisonNonCompare).find((r) => r !== null);
    // Sans description, un cours est aussi sans notions : il est listé là, avec sa preuve.
    if (raison === 'sans-description') return true;
    if (raison) nonCompares.push({ sigle, raison });
    return !raison;
  });
  const poly: CoursPolyCompare[] = [];
  const sansNotions: string[] = [];
  for (const sigle of sigles) {
    const notions = v1[sigle] ?? ajoutees.cours[sigle]?.notions;
    const p = page.get(sigle);
    if (!notions || !p) sansNotions.push(sigle);
    else poly.push({ sigle, notions, charge: { credits: p.credits, heures: p.heures } });
  }
  return { poly, sansNotions, nonCompares };
}

/** Preuve (data/preuves/notions-cours-poly.md) : cours de grille sans notions, faute de description officielle. */
export function preuveNotions(sansNotions: readonly string[], page: ReadonlyMap<string, CoursPage>, copie: CopieEnregistree): string {
  const l: string[] = [];
  l.push('# Cours des grilles LOG sans notions');
  l.push('');
  l.push('Produit par `npm run donnees`. Les notions d’un cours (méthode M) sont tirées de sa description officielle :');
  l.push(`la page du programme enregistrée (${copie.url}, consultée le ${copie.consulteLe}, sha256 ${copie.sha256.slice(0, 12)}…)`);
  l.push('ou le critère v1. Les cours ci-dessous figurent dans au moins une grille transcrite mais la page ne publie pas leur');
  l.push('description : ils n’ont pas de notions et aucune correspondance n’est calculée pour eux. polymtl.ca bloque les');
  l.push('robots : leurs fiches ne peuvent être lues que si l’utilisateur les enregistre.');
  l.push('');
  l.push('| Sigle | Sur la page du programme |');
  l.push('| --- | --- |');
  for (const s of sansNotions) {
    const c = page.get(s);
    l.push(`| ${s} | ${c ? `oui, description vide (« ${c.titre} »)` : 'non (cours retiré ou sigle propre aux grilles 2022-2024)'} |`);
  }
  l.push('');
  return l.join('\n');
}
