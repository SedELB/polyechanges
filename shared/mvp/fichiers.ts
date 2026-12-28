/**
 * Chemins des fichiers JSON statiques, relatifs au dossier des données (`web/public/data/` dans le dépôt, `data/`
 * sous l'adresse du site). Le pipeline les écrit et le web les lit avec ces mêmes fonctions.
 */

/** Un identifiant utilisé dans un chemin : lettres, chiffres, « . », « _ » et « - » seulement. */
const SEGMENT = /^[A-Za-z0-9._-]+$/;

function segment(valeur: string): string {
  if (!SEGMENT.test(valeur) || valeur === '.' || valeur === '..') {
    throw new Error(`Identifiant invalide dans un chemin de données : « ${valeur} »`);
  }
  return valeur;
}

export const FICHIERS = {
  programmes: (): string => 'programmes.json',
  cohortes: (programme: string): string => `cohortes/${segment(programme)}.json`,
  grille: (programme: string, cohorte: string, concentration: string): string =>
    `grilles/${segment(programme)}/${segment(cohorte)}/${segment(concentration)}.json`,
  options: (programme: string): string => `options/${segment(programme)}.json`,
  universites: (): string => 'universites.json',
  coursHotes: (universite: string): string => `cours-hotes/${segment(universite)}.json`,
  /** Toute l'offre d'une université, pour les cours libres ; existe si `FichierCoursHotes.coursLibres` est vrai. */
  coursLibres: (universite: string): string => `cours-libres/${segment(universite)}.json`,
  /** Les paires des cours de grille : le parcours ne télécharge que celles-là. */
  correspondances: (universite: string): string => `correspondances/${segment(universite)}.json`,
  /** Les paires des cours au choix, qu'aucun écran du parcours ne montre. */
  correspondancesAuChoix: (universite: string): string => `correspondances-choix/${segment(universite)}.json`,
  equivalences: (): string => 'equivalences.json',
  equivalencesDe: (sigle: string): string => `equivalences/${segment(sigle)}.json`,
  /** Les notions et les équivalents de chaque cours de Poly, pour les chercher. */
  recherche: (): string => 'recherche.json',
  /** Par université : cours lus, et cours de Poly qui y ont un équivalent. */
  couverture: (): string => 'couverture.json',
  /** Les trois nombres de l'accueil, qui n'a donc pas à lire toutes les fiches. */
  apercu: (): string => 'apercu.json',
} as const;
