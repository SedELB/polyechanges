/**
 * Lit les catalogues officiels des universités d'Europe : `npm run lire-europe -- <universite> [<universite>…]`, ou
 * toutes sans argument. Copies brutes dans data/raw/mvp-cours-hotes/<universite>/, une seule fois par adresse ; écrit
 * data/mvp/cours-hotes/<universite>.json. Les sites sont lus en parallèle, chacun lentement.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { ecrireJson } from '../commun.js';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_COPIES_HOTES } from '../config.js';
import { copieDe } from '../partenaires/copies.js';
import { schemaCollecte, type CoursCollecte } from '../partenaires/coursHotes.js';
import type { CoursEurope, LecteurEurope, Lire } from '../partenaires/europe/modele.js';
import { heuresEnFrancais } from '../partenaires/heures.js';
import { sansDoublons } from '../partenaires/lecteursAsie.js';
import { sansAdresse } from '../partenaires/reprise.js';

const DOSSIER_LECTEURS = 'pipeline/mvp/partenaires/europe';

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
/** Certains sites encodent leurs textes deux fois : il reste « &amp; » une fois la page lue. */
const sansEntites = (t: string): string => t.replace(/&(?:amp;)*(amp|lt|gt|quot|nbsp);/g, (_, e: string) => ENTITES[e]!);
const nettoyer = (t: string): string => sansEntites(sansAdresse(t)).trim();

function versCollecte(lu: CoursEurope): CoursCollecte {
  const { url, page, description, plan, langues, langueDescription, ...c } = lu;
  const source = { url, consulteLe: page.consulteLe.slice(0, 10) };
  const texte = description && nettoyer(description);
  return {
    ...c,
    titre: sansEntites(c.titre),
    heures: c.heures && heuresEnFrancais(c.heures),
    langues,
    source,
    description:
      texte && texte.length >= 20
        ? { texte, plan: plan && nettoyer(plan), langue: langueDescription, source: { ...source, sha256: page.sha256 } }
        : null,
  };
}

async function collecter(universite: string): Promise<void> {
  const { default: lecteur } = (await import(`../partenaires/europe/${universite}.ts`)) as { default: LecteurEurope };
  if (lecteur.universite !== universite) throw new Error(`le lecteur annonce ${lecteur.universite}`);
  const fetcher = createPoliteFetcher({ minDelayMs: lecteur.delaiMs ?? 1500 });
  const lire: Lire = async (url) => {
    const { copie, corps } = await copieDe(url, join(DOSSIER_COPIES_HOTES, universite), fetcher);
    return { corps, consulteLe: copie.consulteLe, sha256: copie.sha256 };
  };
  const cours = sansDoublons(await lecteur.collecter(lire)).map(versCollecte);
  ecrireJson(join(DOSSIER_COLLECTE_HOTES, `${universite}.json`), schemaCollecte.parse({ universite, cours }));
  const n = (f: (c: CoursCollecte) => unknown): number => cours.filter(f).length;
  console.log(
    `${universite} : ${cours.length} cours, ${n((c) => c.description)} décrits (${n((c) => c.description?.langue === 'en')} en anglais, ` +
      `${n((c) => c.description?.langue === 'fr')} en français), ${n((c) => c.langues?.includes('fr'))} donnés en français, ` +
      `${n((c) => c.heures)} avec heures, ${n((c) => c.credits)} avec crédits, ${n((c) => c.niveau)} avec niveau`,
  );
}

const lecteurs = readdirSync(DOSSIER_LECTEURS)
  .filter((f) => /-[a-z]{2}\.ts$/.test(f))
  .map((f) => f.slice(0, -3));
const demandees = process.argv.slice(2);
const inconnues = demandees.filter((u) => !lecteurs.includes(u));
if (inconnues.length > 0) throw new Error(`Aucun lecteur pour ${inconnues.join(', ')}`);
const universites = demandees.length > 0 ? demandees : lecteurs;
const resultats = await Promise.allSettled(universites.map(collecter));
resultats.forEach((r, i) => {
  if (r.status === 'rejected') console.error(`${universites[i]} : ${String(r.reason)}`);
});
if (resultats.some((r) => r.status === 'rejected')) process.exitCode = 1;
