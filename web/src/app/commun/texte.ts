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

/** « Universidad Politécnica de Madrid- Escuela… ETSIDI » : le début du nom et son sigle, pour tenir sur la carte. */
export function nomCourt(nom: string, max = 34): string {
  if (nom.length <= max) return nom;
  const sigle = /(?:\(([^()]{2,14})\)|[-–]\s*([A-Z]{3,10}))\s*$/.exec(nom);
  const fin = sigle?.[1] ?? sigle?.[2] ?? '';
  const place = max - 1 - (fin ? fin.length + 1 : 0);
  const debut = nom.slice(0, place).replace(/[\s,–-]+\S*$/, '');
  return `${debut}…${fin && ` ${fin}`}`;
}

const LISTE = new Intl.ListFormat('fr');

/** « Génie civil », « Génie des mines »… : « Génie civil, des mines et logiciel ». */
export const programmesEnClair = (noms: readonly string[]): string =>
  noms.every((n) => n.startsWith('Génie ')) ? `Génie ${LISTE.format(noms.map((n) => n.slice('Génie '.length)))}` : LISTE.format(noms);

/** « A2024-H2025 » se dit « 2024-2025 ». */
export const annees = (cohorte: string): string => cohorte.replace(/^A(\d{4})-H(\d{4})$/, '$1-$2');
