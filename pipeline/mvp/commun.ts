import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

/** JSON lisible et stable (deux espaces, fin de ligne), pour des fichiers versionnés aux différences lisibles. */
export function ecrireJson(chemin: string, valeur: unknown): void {
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, `${JSON.stringify(valeur, null, 2)}\n`, 'utf8');
}

/** JSON sans espaces, pour un fichier que le site télécharge : une ligne par élément du premier niveau d'un tableau. */
export function ecrireJsonCompact(chemin: string, valeur: unknown): void {
  mkdirSync(dirname(chemin), { recursive: true });
  const texte = Array.isArray(valeur) ? `[\n${valeur.map((v) => JSON.stringify(v)).join(',\n')}\n]` : JSON.stringify(valeur);
  writeFileSync(chemin, `${texte}\n`, 'utf8');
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
