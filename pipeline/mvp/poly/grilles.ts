import { join } from 'node:path';
import type { Grille } from '../../../shared/mvp/index.js';
import { controlerGrille, type Ecart } from './controle.js';
import type { CoursPage } from './pageCours.js';
import type { GrilleTelechargee } from './registreGrilles.js';
import { lireTranscription, versGrille } from './transcription.js';

export interface GrillesTranscrites {
  grilles: Grille[];
  ecarts: Ecart[];
  /** Résumé par grille, pour le rapport de contrôle. */
  resume: { cohorte: string; concentration: string; cours: number }[];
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
    const cours = grille.cours.map((c) => (page.has(c.sigle) ? c : { ...c, sansDescription: true as const }));
    sortie.grilles.push({ ...grille, cours });
    sortie.ecarts.push(...controlerGrille(t, page));
    sortie.resume.push({ cohorte: t.cohorte, concentration: t.concentration, cours: t.cours.length });
  }
  return sortie;
}
