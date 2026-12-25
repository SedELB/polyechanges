import { z } from 'zod';
import {
  SEUIL_PUBLICATION,
  type ChargeCours,
  type Correspondance,
  type NotionCours,
  type Source,
} from '../../../shared/mvp/index.js';
import { comparerNotions, type Ressemblances } from '../../appariement/ressemblances.js';
import { seuilsParNotion, type NearSynonyms } from '../../criterion/content.js';
import type { Embedder } from '../../criterion/embedder.js';
import type { CoursPolyCompare, NotionPoly } from '../poly/notions.js';
import { comparaison, type CollecteHotes } from './coursHotes.js';

/** Une université qui ferme ses cours de cycles supérieurs aux étudiants de bac, et le texte MoveOn qui le dit. */
export interface FermetureCyclesSup {
  universite: string;
  citation: string;
  source: Source;
}

/**
 * Lit, dans les commentaires MoveOn de data/universities.json, la phrase qui ferme les cours de cycles supérieurs aux
 * étudiants de bac ; refuse si la phrase attendue n'y est plus (la source a changé : la règle doit être revue).
 */
export function fermeturesCyclesSup(json: unknown, attendues: Record<string, string>): FermetureCyclesSup[] {
  const universites = z
    .array(
      z.object({
        id: z.string(),
        exchange: z.object({ comments: z.string().nullable() }).passthrough().nullable(),
        provenance: z.record(z.string(), z.object({ url: z.string(), retrievedAt: z.string() }).passthrough()),
      }).passthrough(),
    )
    .parse(json);
  return Object.entries(attendues).map(([id, citation]) => {
    const u = universites.find((x) => x.id === id);
    const p = u?.provenance['exchange.comments'];
    if (!u?.exchange?.comments?.includes(citation) || !p) {
      throw new Error(`${id} : la phrase MoveOn sur les cours de cycles supérieurs est introuvable`);
    }
    return { universite: id, citation, source: { url: p.url, consulteLe: p.retrievedAt } };
  });
}

export interface CoursHoteCompare {
  id: string;
  titre: string;
  description: string;
  plan: string | null;
  charge: ChargeCours;
  horsListe?: true;
  /** Textes anglais lus par le calcul quand la description publiée n'est pas en anglais. */
  calcul?: { titre: string; description: string; plan: string | null };
}

export interface Comparables {
  cours: CoursHoteCompare[];
  sansDescription: number;
  /** Description en coréen seulement : non comparée (décision du 15 déc. 2026). */
  coreenSeulement: number;
  /** Description en chinois seulement : non comparée. */
  chinoisSeulement: number;
  cyclesSuperieursExclus: number;
}

/**
 * Cours de l'université comparés : ceux dont une page officielle publie la description ; sans ceux de cycles
 * supérieurs quand l'université les ferme aux étudiants de bac.
 */
export function coursComparables(collecte: CollecteHotes, cyclesSupFermes: boolean): Comparables {
  let sansDescription = 0;
  let coreenSeulement = 0;
  let chinoisSeulement = 0;
  let cyclesSuperieursExclus = 0;
  const cours: CoursHoteCompare[] = [];
  for (const c of collecte.cours) {
    const raison = comparaison(c, cyclesSupFermes);
    if (raison === 'cycles-superieurs-fermes') cyclesSuperieursExclus++;
    if (raison === 'description-absente') sansDescription++;
    if (raison === 'description-coreen-seulement') coreenSeulement++;
    if (raison === 'description-chinois-seulement') chinoisSeulement++;
    if (raison !== 'comparee' || !c.description) continue;
    if (c.description.texte === undefined) throw new Error(`${collecte.universite} ${c.code} : texte non relu (relireCopiesBrutes)`);
    cours.push({
      id: c.code,
      titre: c.titre,
      description: c.description.texte,
      plan: c.description.plan ?? null,
      charge: { credits: c.credits, heures: c.heures },
      ...(c.horsListe && { horsListe: c.horsListe }),
      ...(c.pourCalcul && { calcul: { titre: c.pourCalcul.titre, description: c.pourCalcul.texte, plan: c.pourCalcul.plan } }),
    });
  }
  return { cours, sansDescription, coreenSeulement, chinoisSeulement, cyclesSuperieursExclus };
}

/** Une correspondance calculée, avant d'y joindre sa relecture. */
export type CorrespondanceCalculee = Omit<Correspondance, 'relecture'>;

/**
 * Vecteurs gardés en mémoire : une notion ou un passage n'est calculé qu'une fois, même d'une université à l'autre.
 * Le modèle lit un texte à la fois : garder un vecteur ou le recalculer donne le même résultat.
 */
export function avecMemoire(embedder: Embedder): Embedder {
  const vus = new Map<string, number[]>();
  return {
    key: embedder.key,
    async embed(textes, genre) {
      const manquants = [...new Set(textes.filter((t) => !vus.has(`${genre}\u0000${t}`)))];
      const vecteurs = manquants.length > 0 ? await embedder.embed(manquants, genre) : [];
      manquants.forEach((t, i) => vus.set(`${genre}\u0000${t}`, vecteurs[i]));
      return textes.map((t) => vus.get(`${genre}\u0000${t}`)!);
    },
  };
}

const libelle = (n: NotionPoly): NotionCours => ({ id: n.id, libelle: n.fr });

/**
 * Méthode M (critère gelé) : une notion du cours de Poly est couverte quand un passage du cours de l'université lui
 * ressemble assez (cosinus ≥ seuil). % = notions couvertes ÷ notions du cours de Poly. Toutes les paires sont rendues :
 * `estPubliee` choisit ensuite, avec la relecture, celles du site. `presqueSynonymes` : règle du critère v2.
 */
export async function calculerCorrespondances(
  poly: readonly CoursPolyCompare[],
  hotes: readonly CoursHoteCompare[],
  embedder: Embedder,
  seuil: number,
  presqueSynonymes?: NearSynonyms,
): Promise<CorrespondanceCalculee[]> {
  const r = await comparerNotions(poly, hotes.map((h) => h.calcul ?? h), avecMemoire(embedder));
  return versCorrespondances(poly, hotes, r, 0, seuil, presqueSynonymes);
}

/** La même règle, sur des ressemblances déjà calculées : le premier de `hotes` y est au rang `premier`. */
export function versCorrespondances(
  poly: readonly CoursPolyCompare[],
  hotes: readonly CoursHoteCompare[],
  r: Ressemblances,
  premier: number,
  seuil: number,
  presqueSynonymes?: NearSynonyms,
): CorrespondanceCalculee[] {
  const resultat: CorrespondanceCalculee[] = [];
  poly.forEach((p, k) => {
    const seuils = seuilsParNotion(r.vecteursNotions.slice(r.debut[k], r.debut[k + 1]), seuil, presqueSynonymes);
    hotes.forEach((h, i) => {
      const trouvees = p.notions.map((_, n) => r.atteint(r.debut[k] + n, premier + i, seuils[n]));
      const notionsCouvertes = p.notions.filter((_, n) => trouvees[n]).map(libelle);
      resultat.push({
        sigle: p.sigle,
        coursHote: h.id,
        pourcentage: (notionsCouvertes.length / p.notions.length) * 100,
        notionsCouvertes,
        notionsManquantes: p.notions.filter((_, n) => !trouvees[n]).map(libelle),
        poly: p.charge,
        hote: h.charge,
        ...(h.horsListe && { horsListe: h.horsListe }),
      });
    });
  });
  return resultat.sort((a, b) => a.sigle.localeCompare(b.sigle) || b.pourcentage - a.pourcentage || a.coursHote.localeCompare(b.coursHote));
}

/** Répartition des % par tranches de 10, pour le rapport ; tout ce qui est sous `SEUIL_PUBLICATION` va ensemble. */
export function repartition(correspondances: readonly CorrespondanceCalculee[]): Record<string, number> {
  const tranche = (pourcentage: number): string => {
    if (pourcentage < SEUIL_PUBLICATION) return `0-${SEUIL_PUBLICATION}`;
    const debut = Math.min(90, Math.floor(pourcentage / 10) * 10);
    return `${Math.max(debut, SEUIL_PUBLICATION)}-${debut + 10}`;
  };
  const tranches: Record<string, number> = Object.fromEntries([0, 25, 30, 40, 50, 60, 70, 80, 90].map((p) => [tranche(p), 0]));
  for (const c of correspondances) tranches[tranche(c.pourcentage)]++;
  return tranches;
}
