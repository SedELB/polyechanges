import { createHash } from 'node:crypto';
import { HANGUL } from './commun.js';
import type { CoursCatalogue, CoursLu, FichierTraductions } from './modele.js';

/** Change dès que le titre ou la description publiés changent. */
export function empreinteDe({ titre, description, titreAnglais }: Pick<CoursLu, 'titre' | 'description' | 'titreAnglais'>): string {
  const textes = [titre, description, ...(titreAnglais ? [titreAnglais] : [])];
  return createHash('sha256').update(JSON.stringify(textes)).digest('hex').slice(0, 16);
}

function texte(
  original: string,
  t: { fr: string; en?: string | undefined } | null | undefined,
  anglais: string | null = null,
  langueOriginale: CoursCatalogue['titre']['langueOriginale'] = HANGUL.test(original) ? 'ko' : 'en',
): CoursCatalogue['titre'] {
  const publie = langueOriginale === 'en' ? original : anglais;
  return { original, langueOriginale, fr: t?.fr ?? null, en: publie ?? t?.en ?? null, enPublie: publie !== null };
}

/** Joint les traductions aux cours lus. Une traduction d'un ancien texte est ignorée. */
export function assembler(lus: CoursLu[], traductions: FichierTraductions): CoursCatalogue[] {
  return lus.map(({ titre, titreAnglais, description, langueDescription, ...reste }) => {
    const trouvee = traductions.cours[reste._id];
    const t = trouvee?.empreinte === empreinteDe({ titre, description, titreAnglais }) ? trouvee : null;
    const { _id, universite, departement, code, autresCodes, niveau, ...suite } = reste;
    return {
      _id,
      universite,
      departement,
      code,
      autresCodes,
      niveau,
      titre: texte(titre, t?.titre, titreAnglais),
      description: description === null ? null : texte(description, t?.description, null, langueDescription),
      categories: t?.categories ?? null,
      ...suite,
      traitement: t ? { par: traductions.par, le: traductions.le } : null,
    };
  });
}

export interface Changements {
  nouveaux: string[];
  disparus: string[];
  modifies: string[];
  aTraduire: string[];
}

/** Ce qui a bougé chez l'université depuis le dernier fichier. */
export function comparer(avant: CoursCatalogue[], apres: CoursCatalogue[]): Changements {
  const anciens = new Map(avant.map((c) => [c._id, c]));
  const ids = new Set(apres.map((c) => c._id));
  const publie = (c: CoursCatalogue) => {
    const { source: _s, sourceDescription: _d, traitement: _t, categories: _c, titre, description, ...reste } = c;
    return JSON.stringify({ ...reste, titre: titre.original, description: description?.original ?? null });
  };
  return {
    nouveaux: apres.filter((c) => !anciens.has(c._id)).map((c) => c._id),
    disparus: avant.filter((c) => !ids.has(c._id)).map((c) => c._id),
    modifies: apres.filter((c) => anciens.has(c._id) && publie(anciens.get(c._id)!) !== publie(c)).map((c) => c._id),
    aTraduire: apres.filter((c) => !c.traitement).map((c) => c._id),
  };
}
