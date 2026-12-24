import type { IdPiece, IdTrimestre } from '@shared/mvp';
import { PIECES, TRIMESTRES } from '@shared/mvp';

/** Comment un cours libre compte à Poly : hors génie (« SSH500x ») ou orientation personnalisée (« ING500x »). */
export type NatureLibre = 'hors-genie' | 'orientation';

/** Ce que l'étudiant écrit lui-même pour sa demande. Gardé dans ce navigateur, jamais envoyé ni mis dans un lien. */
export interface Demande {
  nom: string;
  prenom: string;
  matricule: string;
  courriel: string;
  trimestre: IdTrimestre;
  /** Les trois lettres qui remplacent « ING » dans « ING500x » : Poly les donne, le site ne les devine pas. */
  sigleProgramme: string;
  /** Cours libre (`cleCours`) → comment il compte. */
  natures: Record<string, NatureLibre>;
  /** Université → unité de mesure de ses crédits, si l'étudiant l'a changée. */
  unites: Record<string, string>;
  /** Cours d'accueil (`cleCours`) → ses crédits, quand l'université ne les publie pas là où le site a lu. */
  credits: Record<string, string>;
  /** Les pièces cochées. */
  pretes: IdPiece[];
}

export const DEMANDE_VIDE: Demande = {
  nom: '', prenom: '', matricule: '', courriel: '',
  trimestre: TRIMESTRES[0].id,
  sigleProgramme: '',
  natures: {}, unites: {}, credits: {},
  pretes: [],
};

/** Un cours d'accueil parmi ceux de toutes les universités. */
export const cleCours = (universite: string, coursHote: string): string => `${universite}/${coursHote}`;

const texte = (v: unknown): string => (typeof v === 'string' ? v : '');
function textes<T extends string>(v: unknown, garder: (t: string) => t is T): Record<string, T> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, T] => typeof e[1] === 'string' && garder(e[1])));
}
const tout = (_: string): _ is string => true;
const nature = (t: string): t is NatureLibre => t === 'hors-genie' || t === 'orientation';

/** Relit une demande gardée ; ce qui est illisible repart à vide. */
export function lireDemande(brut: unknown): Demande {
  if (!brut || typeof brut !== 'object') return DEMANDE_VIDE;
  const o = brut as Record<string, unknown>;
  return {
    nom: texte(o['nom']),
    prenom: texte(o['prenom']),
    matricule: texte(o['matricule']),
    courriel: texte(o['courriel']),
    trimestre: TRIMESTRES.find((t) => t.id === o['trimestre'])?.id ?? DEMANDE_VIDE.trimestre,
    sigleProgramme: texte(o['sigleProgramme']),
    natures: textes(o['natures'], nature),
    unites: textes(o['unites'], tout),
    credits: textes(o['credits'], tout),
    pretes: PIECES.filter((p) => !p.produite && Array.isArray(o['pretes']) && o['pretes'].includes(p.id)).map((p) => p.id),
  };
}
