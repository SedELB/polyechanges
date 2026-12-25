import type { IdFichier } from '@shared/mvp';

/** Ce que le site a lu dans un fichier ajouté. Gardé avec lui : les règles qui en dépendent se recalculent quand le plan ou la date changent. */
export type Lu =
  /** Abîmé, protégé par un mot de passe, ou pas du type annoncé. */
  | { genre: 'illisible' }
  /** Une page à signer. `champs` : `null` si la page n'est pas reconnue, ou trop brouillée pour voir ce qui est écrit. */
  | { genre: 'signature'; reconnue: boolean; champs: Record<string, boolean> | null; /** Ce qui est écrit sur le contrat ; absent si rien ne s'y lit. */ texte?: string }
  /** Le texte d'un document, pages séparées par `\f`. `image` : lu sur un scan ou une photo ; vide si rien ne s'y lit. */
  | { genre: 'texte'; texte: string; image?: boolean }
  | { genre: 'photo'; largeur: number; hauteur: number; /** Hauteur de chaque visage, en part de la photo ; `null` si la recherche a échoué. */ visages: number[] | null };

export interface Controle {
  /** `ok` : vérifié. `attention` : à corriger, ou à confirmer soi-même. `info` : le site ne peut pas le dire, et ça ne bloque rien. */
  etat: 'ok' | 'attention' | 'info';
  texte: string;
}

export const LIBELLES: Record<IdFichier, string> = {
  contrat: 'Contrat signé',
  guide: 'Page 2 signée',
  releve: 'Relevé de notes',
  cv: 'CV',
  lettre: 'Lettre de motivation',
  langue: 'Preuve de langue',
  photo: 'Photo',
  projet: 'Formulaire signé',
};
