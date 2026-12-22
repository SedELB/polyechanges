import type { CoursCatalogue } from '../../catalogue/modele.js';
import { DESCRIPTION_D_UN_AUTRE_COURS } from '../config.js';
import type { CollecteHotes, CoursCollecte } from './coursHotes.js';

const heures = (h: CoursCatalogue['heures']): string | null => {
  if (!h) return null;
  const parts = [h.cours > 0 && `${h.cours} h de cours`, h.laboratoire > 0 && `${h.laboratoire} h de laboratoire`].filter(Boolean);
  return parts.length > 0 ? `${parts.join(' et ')} par semaine` : null;
};

/**
 * Ajoute à la collecte les cours que le catalogue de l'université décrit et que la collecte n'a pas (choix de
 * l'utilisateur, 22 déc. 2026). `listesDeSession` : la collecte vient des listes de cours donnés, donc un cours
 * ajouté est au catalogue sans être dans ces listes (`horsListe`).
 */
export function ajouterCatalogue(collecte: CollecteHotes, catalogue: readonly CoursCatalogue[], listesDeSession: boolean): CollecteHotes {
  const connus = new Set(collecte.cours.map((c) => c.code));
  const ajoutes = catalogue.flatMap((c): CoursCollecte[] => {
    if (!c.description || [c.code, ...c.autresCodes].some((code) => connus.has(code))) return [];
    const { url, consulteLe } = c.source;
    return [
      {
        code: c.code,
        titre: c.titre.original,
        credits: c.credits,
        heures: heures(c.heures),
        niveau: c.niveau,
        source: { url, consulteLe },
        description:
          c._id in DESCRIPTION_D_UN_AUTRE_COURS
            ? null
            : {
                texte: c.description.original,
                plan: null,
                langue: c.description.langueOriginale,
                source: c.sourceDescription ?? c.source,
              },
        ...(listesDeSession && { horsListe: true as const }),
      },
    ];
  });
  return { ...collecte, cours: [...collecte.cours, ...ajoutes] };
}
