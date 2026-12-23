import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Espace insécable → espace, espaces multiples → un seul, `trim`. */
export function texte(s: string): string {
  return s.replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Identifiant de fichier tiré d'un nom publié : sans accents, minuscules, « - » entre les mots. */
export function identifiant(nom: string): string {
  const id = nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (id === '') throw new Error(`Nom sans identifiant possible : « ${nom} »`);
  return id;
}

export const sha256 = (contenu: Buffer | string): string => createHash('sha256').update(contenu).digest('hex');

/**
 * Écrit un fichier seulement si son contenu change. Sous Windows, le serveur de développement, qui surveille le dossier
 * des données, bloque parfois un fichier un court instant : l'écriture est alors retentée.
 */
function ecrire(chemin: string, contenu: string): void {
  mkdirSync(dirname(chemin), { recursive: true });
  if (existsSync(chemin) && readFileSync(chemin, 'utf8') === contenu) return;
  for (let essai = 1; ; essai++) {
    try {
      writeFileSync(chemin, contenu, 'utf8');
      return;
    } catch (e) {
      if (essai === 20 || !['UNKNOWN', 'EBUSY', 'EPERM'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
    }
  }
}

/** JSON lisible et stable (deux espaces, fin de ligne), pour des fichiers versionnés aux différences lisibles. */
export function ecrireJson(chemin: string, valeur: unknown): void {
  ecrire(chemin, `${JSON.stringify(valeur, null, 2)}\n`);
}

/** JSON sans espaces, pour un fichier que le site télécharge : une ligne par élément du premier niveau d'un tableau. */
export function ecrireJsonCompact(chemin: string, valeur: unknown): void {
  const texte = Array.isArray(valeur) ? `[\n${valeur.map((v) => JSON.stringify(v)).join(',\n')}\n]` : JSON.stringify(valeur);
  ecrire(chemin, `${texte}\n`);
}

/** Date ISO `AAAA-MM-JJ` d'un instant. */
export const jourIso = (instant: Date): string => instant.toISOString().slice(0, 10);

/** Lit une page enregistrée et vérifie que c'est bien la copie datée (même empreinte). */
export function lireCopieEnregistree(copie: { fichier: string; sha256: string }): string {
  const contenu = readFileSync(copie.fichier);
  const empreinte = sha256(contenu);
  if (empreinte !== copie.sha256) {
    throw new Error(`La copie ${copie.fichier} a changé (sha256 ${empreinte}, attendu ${copie.sha256}) : vérifie sa date`);
  }
  return contenu.toString('utf8');
}
