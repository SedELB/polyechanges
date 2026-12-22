import type { CoursCatalogue } from '../../catalogue/modele.js';
import { DESCRIPTION_D_UN_AUTRE_COURS } from '../config.js';
import type { CollecteHotes, CoursCollecte } from './coursHotes.js';

const heures = (h: CoursCatalogue['heures']): string | null => {
  if (!h) return null;
  const parts = [h.cours > 0 && `${h.cours} h de cours`, h.laboratoire > 0 && `${h.laboratoire} h de laboratoire`].filter(Boolean);
  return parts.length > 0 ? `${parts.join(' et ')} par semaine` : null;
};

/** La description du catalogue, sauf si l'université y a mis celle d'un autre cours. */
const descriptionDe = (c: CoursCatalogue): CoursCollecte['description'] =>
  c.description && !(c._id in DESCRIPTION_D_UN_AUTRE_COURS)
    ? { texte: c.description.original, plan: null, langue: c.description.langueOriginale, source: c.sourceDescription ?? c.source }
    : null;

/**
 * Un cours de la collecte sans description en anglais prend celle du catalogue, si l'université l'y publie en anglais :
 * le modèle du critère ne lit que l'anglais. Notre traduction d'un texte coréen ne compte pas.
 */
function avecAnglais(c: CoursCollecte, parCode: ReadonlyMap<string, CoursCatalogue>): CoursCollecte {
  if (c.description?.langue === 'en') return c;
  const lu = parCode.get(c.code);
  const description = lu ? descriptionDe(lu) : null;
  return description?.langue === 'en' ? { ...c, description } : c;
}

/**
 * Complète la collecte par le catalogue : description anglaise des cours qui n'en ont pas (`avecAnglais`), puis cours que
 * le catalogue décrit et que la collecte n'a pas (choix de l'utilisateur, 22 déc. 2026). `listesDeSession` : la collecte
 * vient des listes de cours donnés, donc un cours ajouté est au catalogue sans être dans ces listes (`horsListe`).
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
        description: descriptionDe(c),
        ...(listesDeSession && { horsListe: true as const }),
      },
    ];
  });
  const parCode = new Map(catalogue.map((c) => [c.code, c]));
  return { ...collecte, cours: [...collecte.cours.map((c) => avecAnglais(c, parCode)), ...ajoutes] };
}
