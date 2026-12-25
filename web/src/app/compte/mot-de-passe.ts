/** La règle de mot de passe du projet Firebase, réglée dans sa console : à changer aux deux endroits. */
const MIN = 10;
const SORTES: readonly (readonly [string, RegExp])[] = [
  ['une majuscule', /[A-Z]/],
  ['une minuscule', /[a-z]/],
  ['un chiffre', /[0-9]/],
  // Les seuls symboles que Firebase compte : pas l'espace, ni « + », ni « = ».
  ['un symbole (comme ! ? # ou -)', /[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`-]/],
];
const LISTE = new Intl.ListFormat('fr');

export const REGLE_MOT_DE_PASSE = `Au moins ${MIN} caractères, avec ${LISTE.format(SORTES.map(([nom]) => nom))}.`;

/** Ce qui manque à un nouveau mot de passe ; `null` s'il suit la règle. */
export function manqueMotDePasse(mot: string): string | null {
  const reste = MIN - mot.length;
  const manque = SORTES.filter(([, forme]) => !forme.test(mot)).map(([nom]) => nom);
  if (reste > 0) manque.unshift(`${reste} caractère${reste > 1 ? 's' : ''} (${MIN} au moins)`);
  return manque.length ? `Il manque ${LISTE.format(manque)}.` : null;
}
