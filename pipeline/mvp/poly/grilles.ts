import { join } from 'node:path';
import type { Grille } from '../../../shared/mvp/index.js';
import { controlerGrille, type Ecart } from './controle.js';
import type { CoursPage } from './pageCours.js';
import type { GrilleTelechargee } from './registreGrilles.js';
import { lireTranscription, versGrille } from './transcription.js';

/**
 * Versions anglaises d'un cours, reliées par « OU » à la version française sur les grilles 2023 et 2024 (« LOG8371E OU
 * LOG8371 ») : c'est le même cours, seule la française est publiée (choix de l'utilisateur, 23 déc. 2026).
 */
const VERSIONS_ANGLAISES: ReadonlySet<string> = new Set(['LOG8371E']);

export interface GrillesTranscrites {
  grilles: Grille[];
  ecarts: Ecart[];
  /** Résumé par grille, pour le rapport de contrôle. */
  resume: { cohorte: string; concentration: string; cours: number }[];
}

/** Les mots coupés par un point (« Struct. de donn. »). */
const coupes = (titre: string): number => titre.match(/\p{L}\.(?=\s|$)/gu)?.length ?? 0;

/** Le titre de la page du programme en dit-il plus que celui de la grille ? Il lui arrive d'être le plus abrégé des deux. */
export function plusComplet(page: string, grille: string): boolean {
  const ecart = coupes(page) - coupes(grille);
  return ecart < 0 || (ecart === 0 && page.length > grille.length);
}

/**
 * Lit la transcription de chaque grille du registre (`<dossier>/<cohorte>/<concentration>.json`), la convertit au
 * format du contrat et la contrôle avec la page officielle des cours. Une grille du registre sans transcription est
 * une erreur : rien n'est exporté à moitié.
 */
export function grillesTranscrites(
  registre: readonly GrilleTelechargee[],
  dossier: string,
  programme: string,
  page: Map<string, CoursPage>,
): GrillesTranscrites {
  const sortie: GrillesTranscrites = { grilles: [], ecarts: [], resume: [] };
  for (const g of registre) {
    const t = lireTranscription(join(dossier, g.cohorte, `${g.concentration}.json`));
    if (t.cohorte !== g.cohorte || t.concentration !== g.concentration) {
      throw new Error(`Transcription ${g.cohorte}/${g.concentration} : cohorte ou concentration différente dans le fichier`);
    }
    const grille = versGrille(t, registre, programme);
    // Un cours retiré de la page du programme n'a plus de description publiée : le site doit pouvoir le dire.
    const cours = grille.cours
      .filter((c) => !VERSIONS_ANGLAISES.has(c.sigle))
      .map((c) => {
        const p = page.get(c.sigle);
        if (!p) return { ...c, sansDescription: true as const };
        return {
          ...c,
          ...(p.lien.includes('/programmes/cours/') && { lien: p.lien }),
          ...(plusComplet(p.titre, c.titre) && { titreComplet: p.titre }),
        };
      });
    sortie.grilles.push({ ...grille, cours });
    sortie.ecarts.push(...controlerGrille(t, page));
    sortie.resume.push({ cohorte: t.cohorte, concentration: t.concentration, cours: t.cours.length });
  }
  return sortie;
}
