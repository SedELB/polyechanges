import { zipSync } from 'fflate';
import type { IdFichier } from '@shared/mvp';

export interface FichierPaquet {
  nom: string;
  contenu: Blob;
}

/** L'ordre et le nom des fichiers du paquet : celui où Poly demande les pièces. */
const NOMS: Record<IdFichier | 'tableau', string> = {
  contrat: 'contrat-etudes-signe',
  tableau: 'tableau-descriptif-cours',
  guide: 'guide-contrats-page-2-signee',
  releve: 'releve-de-notes',
  cv: 'cv',
  lettre: 'lettre-de-motivation',
  langue: 'preuve-de-langue',
  photo: 'photo',
  projet: 'projet-integrateur',
};
const ORDRE = Object.keys(NOMS) as (IdFichier | 'tableau')[];

export interface PieceAEmpaqueter {
  id: IdFichier | 'tableau';
  extension: string;
  contenu: Blob;
  /** L'université, quand il y a une pièce par choix. */
  pour?: string;
}

/** « 4-releve-de-notes.pdf » : des noms qui disent quoi déposer où. */
export function nommer(pieces: readonly PieceAEmpaqueter[]): FichierPaquet[] {
  return [...pieces]
    .sort((a, b) => ORDRE.indexOf(a.id) - ORDRE.indexOf(b.id))
    .map((p, i) => ({ nom: `${i + 1}-${NOMS[p.id]}${p.pour ? `-${p.pour}` : ''}.${p.extension === 'jpeg' ? 'jpg' : p.extension}`, contenu: p.contenu }));
}

/** Un seul ZIP, sans recompresser : les PDF et les photos le sont déjà. */
export async function empaqueter(fichiers: readonly FichierPaquet[]): Promise<Uint8Array<ArrayBuffer>> {
  const contenus = await Promise.all(fichiers.map(async (f) => [f.nom, new Uint8Array(await f.contenu.arrayBuffer())] as const));
  return new Uint8Array(zipSync(Object.fromEntries(contenus), { level: 0 }));
}
