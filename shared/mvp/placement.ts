/**
 * Où va une correspondance : publiée ou non (pipeline), puis en premier, à part ou écartée (site). L'avis de la relecture
 * décide, pas le % (choix de l'utilisateur, 22 déc. 2026).
 */
import { SEUIL_PUBLICATION, type Correspondance, type JugementRelecture } from './contrat.js';

/** `'equivalente'` : proposée en premier ; `'a-part'` : faible ou pas encore relue ; `'ecartee'` : jugée non équivalente. */
export type Place = 'equivalente' | 'a-part' | 'ecartee';

const PLACE: Record<JugementRelecture, Place> = {
  elevee: 'equivalente',
  moyenne: 'equivalente',
  faible: 'a-part',
  'pas-equivalent': 'ecartee',
};

const RANG: Record<JugementRelecture, number> = { elevee: 0, moyenne: 1, faible: 2, 'pas-equivalent': 4 };
const RANG_NON_RELUE = 3;

export function placeDe(c: Pick<Correspondance, 'relecture'>): Place {
  return c.relecture ? PLACE[c.relecture.jugement] : 'a-part';
}

/**
 * La paire est-elle publiée ? Sous `SEUIL_PUBLICATION`, il faut qu'elle soit relue et pas jugée non équivalente, ou que ce
 * soit le cours le plus proche d'une université qui n'a rien de mieux.
 */
export function estPubliee(c: Pick<Correspondance, 'relecture' | 'pourcentage' | 'plusProche'>): boolean {
  return c.pourcentage >= SEUIL_PUBLICATION || c.plusProche === true || (c.relecture !== null && placeDe(c) !== 'ecartee');
}

/**
 * Ordre d'affichage dans une université : le meilleur avis d'abord ; à avis égal, un cours vu dans une liste de cours
 * donnés, puis celui qu'une comparaison directe préfère, sinon le plus compatible selon le moteur, qui y prévoit mieux les
 * juges que le % (`data/appariement/BANC.md`), puis le % le plus haut.
 */
export function comparerPaires(a: Correspondance, b: Correspondance): number {
  const rang = (c: Correspondance): number => (c.relecture ? RANG[c.relecture.jugement] : RANG_NON_RELUE);
  return (
    rang(a) - rang(b) ||
    Number(a.horsListe ?? false) - Number(b.horsListe ?? false) ||
    (b.ordre ?? b.compatibilite ?? 0) - (a.ordre ?? a.compatibilite ?? 0) ||
    b.pourcentage - a.pourcentage
  );
}
