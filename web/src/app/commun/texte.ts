/** Minuscules, sans accents : « Securite » trouve « Sécurité ». */
export const plat = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Vrai si `texte` contient tous les mots de `recherche`, sans tenir compte des accents ni des majuscules. */
export const contient = (texte: string, recherche: string): boolean => {
  const t = plat(texte);
  return plat(recherche)
    .split(/\s+/)
    .every((m) => t.includes(m));
};
