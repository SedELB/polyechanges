import { type FichierOptions, jamaisAuContrat } from '@shared/mvp';
import { aJour, type ChoixGrille } from '../parcours/parcours';
import { type CaseGrille, coursDe, type Emplacement, emplacementsDe, estLibre, type GrilleAffichee, type Orientation, poser } from './auChoix';
import { modeDe } from './regles';

/** Ce que des cours choisis avant la grille y deviennent. */
export interface Prise {
  choix: ChoixGrille;
  /** Mis à faire en échange. */
  ajoutes: string[];
  /** Ceux qui commencent une orientation personnalisée : le seul endroit de la grille qui les accepte. */
  personnalises: string[];
  /** Déjà complétés : ils le restent. */
  faits: string[];
  /** Pas dans cette grille, plus de case libre pour eux, ou jamais permis dans un contrat d'études. */
  sansPlace: string[];
}

const personnalisee = (o: Orientation): boolean => o.listes.some(estLibre);
const estOrientation = (cases: readonly CaseGrille[], { cle }: Pick<Emplacement, 'cle'>): boolean => cases.some((c) => c.cle === cle && c.orientations.length > 0);

/**
 * Met des cours « À faire en échange » : à leur place s'ils sont dans la grille, sinon dans la première case libre qui les
 * accepte. Une case d'orientation sert à l'orientation commencée ; s'il n'y en a pas et que rien d'autre ne va, à
 * l'orientation personnalisée, qui accepte tout cours du baccalauréat.
 */
export function prendre(grille: GrilleAffichee, cases: readonly CaseGrille[], options: FichierOptions, depart: ChoixGrille, sigles: readonly string[]): Prise {
  let choix = depart;
  const prise: Omit<Prise, 'choix'> = { ajoutes: [], personnalises: [], faits: [], sansPlace: [] };
  const libres = emplacementsDe(grille).filter((e) => e.cours === null && e.section.type !== 'projet-integrateur');
  for (const sigle of new Set(sigles.map(aJour))) {
    const mode = modeDe(sigle, choix);
    if (mode === 'echange') continue;
    if (mode === 'complete') {
      prise.faits.push(sigle);
      continue;
    }
    const cours = grille.cours.find((c) => c.sigle === sigle);
    if (cours) {
      if (jamaisAuContrat(cours)) prise.sansPlace.push(sigle);
      else {
        choix = { ...choix, aFaireEnEchange: [...choix.aFaireEnEchange, sigle] };
        prise.ajoutes.push(sigle);
      }
      continue;
    }
    const option = options.cours.find((c) => c.sigle === sigle && c.comparaison !== 'projet-ou-stage' && !jamaisAuContrat(c));
    const libre = (orientation: (o: Orientation) => boolean): Emplacement | undefined =>
      libres.find((e) => {
        const c = cases.find((x) => x.cle === e.cle);
        const listes = c && (c.orientations.length > 0 ? c.orientations.find(orientation)?.listes : c.listes);
        return listes?.some((l) => coursDe(l, options, c?.exclus).some((o) => o.sigle === sigle));
      });
    let place = option && libre((o) => o.nom === choix.orientation);
    let orientation: string | null = null;
    if (option && !place && !choix.orientation) {
      place = libre(personnalisee);
      orientation = cases.find((c) => c.cle === place?.cle)?.orientations.find(personnalisee)?.nom ?? null;
    }
    if (!option || !place) {
      prise.sansPlace.push(sigle);
      continue;
    }
    libres.splice(libres.indexOf(place), 1);
    choix = poser(choix, place, option, orientation, place.rang);
    prise.ajoutes.push(sigle);
    if (choix.orientation && choix.orientation !== depart.orientation && estOrientation(cases, place)) prise.personnalises.push(sigle);
  }
  return { choix, ...prise };
}

const liste = (sigles: readonly string[]): string => sigles.join(', ').replace(/, ([^,]*)$/, ' et $1');

/** « 3 cours ajoutés à l'échange. INF1007 est déjà fait. » */
export function direPrise({ ajoutes, personnalises, faits, sansPlace }: Omit<Prise, 'choix'>): string {
  const n = ajoutes.length;
  return [
    n > 0 ? `${n} cours ajouté${n > 1 ? 's' : ''} à l’échange` : 'Aucun cours de plus dans l’échange',
    personnalises.length > 0 && `${liste(personnalises)} en orientation personnalisée`,
    faits.length > 0 && `${liste(faits)} ${faits.length > 1 ? 'sont déjà faits' : 'est déjà fait'}`,
    sansPlace.length > 0 && `Pas de place dans ta grille pour ${liste(sansPlace)}`,
  ]
    .filter(Boolean)
    .join('. ');
}
