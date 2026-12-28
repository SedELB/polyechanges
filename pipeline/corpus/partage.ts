/**
 * Partager la base entre les développeurs : un fichier compressé et sa fiche (date, taille, empreinte), à déposer dans un dépôt
 * GitHub privé. Les textes appartiennent aux universités : ils ne vont jamais dans le dépôt public du site.
 */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { constants, createZstdCompress, createZstdDecompress } from 'node:zlib';
import Database from 'better-sqlite3';
import { z } from 'zod';

/** Le dépôt privé et l'étiquette de la version partagée. `CORPUS_DEPOT` en choisit un autre. */
export const DEPOT = process.env['CORPUS_DEPOT'] ?? 'Rayenskill/polyechanges-corpus';
export const ETIQUETTE = 'corpus';
export const DOSSIER_PARTAGE = 'data/base/partage';
export const [PAQUET, FICHE] = ['corpus.sqlite.zst', 'corpus.json'] as const;
/** GitHub refuse un fichier de 2 Gio et plus dans une version. */
export const TAILLE_MAXIMALE = 2 * 1024 ** 3;

const fiche = z.strictObject({
  faiteLe: z.iso.datetime(),
  /** Du fichier compressé, puis de la base. */
  taille: z.number().int().positive(),
  tailleBase: z.number().int().positive(),
  /** Empreinte de la base décompressée. */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  universites: z.record(z.string(), z.number().int().nonnegative()),
});
export type Fiche = z.infer<typeof fiche>;

export async function empreinte(chemin: string): Promise<string> {
  const h = createHash('sha256');
  await pipeline(createReadStream(chemin), h);
  return h.digest('hex');
}

/** Combien de cours par université. */
export function compter(chemin: string): Record<string, number> {
  const db = new Database(chemin, { readonly: true });
  try {
    return Object.fromEntries(db.prepare('SELECT universite, count(*) FROM cours GROUP BY universite ORDER BY universite').raw().all() as [string, number][]);
  } finally {
    db.close();
  }
}

/** Compresse la base et écrit sa fiche. */
export async function emballer(base: string, dossier = DOSSIER_PARTAGE): Promise<Fiche> {
  mkdirSync(dossier, { recursive: true });
  const paquet = join(dossier, PAQUET);
  await pipeline(createReadStream(base), createZstdCompress({ params: { [constants.ZSTD_c_compressionLevel]: 12, [constants.ZSTD_c_enableLongDistanceMatching]: 1 } }), createWriteStream(paquet));
  const f = { faiteLe: new Date().toISOString(), taille: statSync(paquet).size, tailleBase: statSync(base).size, sha256: await empreinte(base), universites: compter(base) };
  if (f.taille >= TAILLE_MAXIMALE) throw new Error(`${paquet} fait ${f.taille} octets : GitHub en accepte moins de ${TAILLE_MAXIMALE}`);
  writeFileSync(join(dossier, FICHE), `${JSON.stringify(f, null, 2)}\n`);
  return f;
}

/** Remet la base en place. L'ancienne n'est remplacée que si la nouvelle est entière. */
export async function deballer(base: string, dossier = DOSSIER_PARTAGE): Promise<Fiche> {
  const f = fiche.parse(JSON.parse(readFileSync(join(dossier, FICHE), 'utf8')));
  const brouillon = `${base}.recue`;
  try {
    await pipeline(createReadStream(join(dossier, PAQUET)), createZstdDecompress(), createWriteStream(brouillon));
    const lue = await empreinte(brouillon);
    if (lue !== f.sha256) throw new Error('la base reçue est abîmée : son empreinte ne correspond pas à la fiche');
    if (existsSync(base)) rmSync(base);
    renameSync(brouillon, base);
  } finally {
    rmSync(brouillon, { force: true });
  }
  return f;
}

export const resume = (f: Fiche): string =>
  `${Object.values(f.universites).reduce((a, b) => a + b, 0)} cours de ${Object.keys(f.universites).length} universités, faite le ${f.faiteLe.slice(0, 10)}, ${(f.taille / 1e6).toFixed(0)} Mo à télécharger (${(f.tailleBase / 1e6).toFixed(0)} Mo une fois ouverte)`;
