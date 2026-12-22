import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { PoliteFetcher } from '../../fetch/politeFetch.js';

/** Une page officielle téléchargée poliment et rangée telle que reçue (copie brute). */
export interface CopieBrute {
  url: string;
  consulteLe: string;
  sha256: string;
  contentType: string;
  /** Chemin de la copie, relatif au dossier des copies. */
  fichier: string;
}

const INDEX = 'index.json';
const EXTENSIONS = [['pdf', 'pdf'], ['json', 'json'], ['spreadsheet', 'xlsx']] as const;

export function lireIndex(dossier: string): CopieBrute[] {
  const chemin = join(dossier, INDEX);
  return existsSync(chemin) ? (JSON.parse(readFileSync(chemin, 'utf8')) as CopieBrute[]) : [];
}

/**
 * Rend la copie brute d'une adresse : celle déjà rangée si elle existe (aucun nouveau téléchargement), sinon la
 * télécharge avec le téléchargeur poli (robots.txt, délai par hôte), la range sous son sha256 et la note à l'index.
 */
export async function copieDe(
  url: string,
  dossier: string,
  fetcher: PoliteFetcher | null,
  maintenant: () => Date = () => new Date(),
): Promise<{ copie: CopieBrute; corps: Buffer }> {
  const index = lireIndex(dossier);
  const deja = index.find((c) => c.url === url);
  if (deja) return { copie: deja, corps: readFileSync(join(dossier, deja.fichier)) };
  if (!fetcher) throw new Error(`Aucune copie brute de ${url} dans ${dossier}`);
  const r = await fetcher.get(url);
  const sha256 = createHash('sha256').update(r.body).digest('hex');
  const fichier = `${sha256}.${EXTENSIONS.find(([type]) => r.contentType.includes(type))?.[1] ?? 'html'}`;
  mkdirSync(dossier, { recursive: true });
  writeFileSync(join(dossier, fichier), r.body);
  const copie: CopieBrute = { url, consulteLe: maintenant().toISOString(), sha256, contentType: r.contentType, fichier };
  writeFileSync(join(dossier, INDEX), `${JSON.stringify([...index, copie], null, 2)}\n`);
  return { copie, corps: r.body };
}

export type TextesHorsGit = Record<string, { texte: string; plan: string | null }>;

/** Range les textes gardés hors de git, sans perdre ceux qu'une autre commande y a mis. */
export function ajouterTextesHorsGit(chemin: string, textes: TextesHorsGit): void {
  const deja = existsSync(chemin) ? (JSON.parse(readFileSync(chemin, 'utf8')) as TextesHorsGit) : {};
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, `${JSON.stringify({ ...deja, ...textes }, null, 2)}\n`);
}
