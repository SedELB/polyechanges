import type { CoursPolyResume, Equivalent, FichierEquivalences } from '@shared/mvp';
import { langueDuCours, NIVEAU } from '../correspondance/paire';

/** Un des cours choisis, dans une université. */
export interface LigneClassee {
  cours: CoursPolyResume;
  /** Le cours d'accueil qui le remplace, ou le plus proche ; `null` si aucun n'a été lu là-bas. */
  hote: Equivalent | null;
  /** Il a une bonne équivalence, et ce cours d'accueil ne sert à aucun autre des cours choisis. */
  bon: boolean;
  /** Pourquoi une bonne équivalence ne compte pas ici : déjà prise par ce cours de Poly, ou pas donnée en français. */
  pris: string | null;
  pasEnFrancais: boolean;
}

export interface UniversiteClassee {
  id: string;
  lignes: LigneClassee[];
  bons: number;
}

/**
 * Donne à chaque cours un cours d'accueil à lui, pour en couvrir le plus possible : un même cours d'accueil ne remplace pas
 * deux cours de Poly (couplage maximal, chemins augmentants). `candidats` : du meilleur au moins bon.
 */
function attribuer(candidats: readonly (readonly Equivalent[])[]): Map<string, number> {
  const par = new Map<string, number>();
  const placer = (i: number, vus: Set<string>): boolean => {
    const libre = candidats[i].find((e) => !par.has(e.code));
    if (libre) {
      par.set(libre.code, i);
      return true;
    }
    for (const { code } of candidats[i]) {
      if (vus.has(code)) continue;
      vus.add(code);
      if (!placer(par.get(code)!, vus)) continue;
      par.set(code, i);
      return true;
    }
    return false;
  };
  candidats.forEach((_, i) => placer(i, new Set()));
  return par;
}

/** Les universités où au moins un des cours a une bonne équivalence, celles qui en couvrent le plus d'abord. */
export function classer(cours: readonly CoursPolyResume[], fichiers: ReadonlyMap<string, FichierEquivalences>, enFrancais = false): UniversiteClassee[] {
  const lus = cours.flatMap((c) => {
    const f = fichiers.get(c.sigle);
    return f ? [{ cours: c, ...f }] : [];
  });
  const universites = [...new Set(lus.flatMap((f) => f.equivalents.map((e) => e.universite)))];
  return universites
    .map((id): UniversiteClassee => {
      const tous = lus.map((f) => f.equivalents.filter((e) => e.universite === id));
      const candidats = tous.map((l) => (enFrancais ? l.filter((e) => e.langues?.includes('fr')) : l));
      const par = attribuer(candidats);
      const lignes = lus.map((f, i): LigneClassee => {
        const mien = candidats[i].find((e) => par.get(e.code) === i);
        const autre = candidats[i].at(0);
        return {
          cours: f.cours,
          hote: mien ?? autre ?? tous[i].at(0) ?? f.pistes.find((e) => e.universite === id) ?? null,
          bon: mien !== undefined,
          pris: !mien && autre ? lus[par.get(autre.code)!].cours.sigle : null,
          pasEnFrancais: !autre && tous[i].length > 0,
        };
      });
      return { id, lignes, bons: lignes.filter((l) => l.bon).length };
    })
    .filter((u) => u.bons > 0)
    .sort((a, b) => b.bons - a.bons || elevees(b) - elevees(a));
}

const elevees = (u: UniversiteClassee): number => u.lignes.filter((l) => l.bon && l.hote?.avis === 'elevee').length;

/** « 7,5 crédits là-bas · Premier cycle · Donné en français ». */
export function precisions(e: Equivalent): string {
  const langues = langueDuCours(e.langues);
  return [
    e.credits === null ? 'Crédits Non disponible' : `${String(e.credits).replace('.', ',')} crédits là-bas`,
    e.niveau && NIVEAU[e.niveau],
    langues && `Donné en ${langues}`,
    e.heures,
  ]
    .filter(Boolean)
    .join(' · ');
}
