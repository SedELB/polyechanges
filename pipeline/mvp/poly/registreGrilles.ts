import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { sha256 } from '../commun.js';

/** Une grille PDF téléchargée : où elle a été lue, quand, et l'empreinte de la copie brute gardée. */
export interface GrilleTelechargee {
  cohorte: string;
  concentration: string;
  /** Nom de la concentration tel que publié (texte du lien). */
  nom: string;
  url: string;
  consulteLe: string;
  sha256: string;
  /** Copie brute, relative à la racine du dépôt. */
  fichier: string;
}

export interface RegistreGrilles {
  /** Page d'où viennent les liens. */
  page: { url: string; consulteLe: string };
  grilles: GrilleTelechargee[];
}

const schema = z.strictObject({
  page: z.strictObject({ url: z.string().url(), consulteLe: z.string().regex(/^\d{4}-\d{2}-\d{2}/) }),
  grilles: z.array(
    z.strictObject({
      cohorte: z.string().regex(/^A\d{4}-H\d{4}$/),
      concentration: z.string().regex(/^[a-z0-9-]+$/),
      nom: z.string().min(1),
      url: z.string().url(),
      consulteLe: z.string().regex(/^\d{4}-\d{2}-\d{2}T/),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
      fichier: z.string().min(1),
    }),
  ),
});

export function lireRegistre(chemin: string): RegistreGrilles {
  return schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));
}

/** Lit la copie brute d'une grille et vérifie qu'elle est bien celle du registre. */
export function lireCopie(grille: GrilleTelechargee): Buffer {
  const contenu = readFileSync(grille.fichier);
  const empreinte = sha256(contenu);
  if (empreinte !== grille.sha256) {
    throw new Error(`La copie ${grille.fichier} a changé (sha256 ${empreinte}, registre ${grille.sha256})`);
  }
  return contenu;
}
