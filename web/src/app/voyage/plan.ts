import { CHARGE_ECHANGE } from '@shared/mvp';
import { nomCourt } from '../universite/geo';

/**
 * Le trajet de l'étudiant : son profil, sa grille, puis pour chaque choix l'université et ses cours, le bilan, et une branche
 * par dossier. Ce fichier dit où mène chaque page, ce qui est fait et par où passe le train ; le tracé est dans `geometrie.ts`.
 */
export const PROFIL = 0;
export const GRILLE = 1;
export const BILAN = 8;
/** Le rang d'une université, au féminin. */
const RANGS = ['1re', '2e', '3e'];
/** L'arrêt « université » du choix `n` (0, 1, 2) ; ses cours sont au suivant. */
export const arretUniversite = (n: number): number => 2 + 2 * n;
export const arretCours = (n: number): number => 3 + 2 * n;
/** Le dossier du choix `n`, au bout de sa branche. */
export const arretDossier = (n: number): number => BILAN + 1 + n;
/** Le choix d'un arrêt, ou `null` : le profil, la grille et le bilan valent pour tous. */
export const choixDe = (arret: number): number | null => (arret <= GRILLE || arret === BILAN ? null : arret > BILAN ? arret - arretDossier(0) : Math.floor((arret - 2) / 2));
/** « 1er », « 2e ». */
export const rangDe = (n: number): string => (n === 0 ? '1er' : `${n + 1}e`);

/** Une navigation qui finit une étape (`info` du routeur) : elle montre le voyage. */
export const AVANCE = 'avance';

/** Où en est le dossier d'un choix. */
export interface AvanceeDossier {
  pretes: number;
  total: number;
  /** Il attend celui d'avant. */
  ferme: boolean;
}

/** Un choix d'université, vu du trajet. */
export interface Choix {
  id: string;
  nom: string;
  cours: number;
  credits: number;
  /** Assez de crédits pour partir. */
  complet: boolean;
  /** `null` tant que ses pièces ne sont pas lues. */
  dossier: AvanceeDossier | null;
}

/** Ce que l'étudiant a fait jusqu'ici ; un texte (même vide) si l'étape est finie, sinon `null`. */
export interface Avancement {
  profil: string | null;
  grille: string | null;
  choix: readonly Choix[];
  bilan: boolean;
}

export interface Arret {
  rang: number;
  titre: string;
  detail: string;
  /** La couleur de sa ligne : les étapes de Poly, ou l'échange. */
  ligne: 'poly' | 'echange';
  etat: 'fait' | 'ici' | 'avenir';
  /** Un choix que l'étudiant n'a pas fait, une fois rendu au bilan. */
  saute: boolean;
  /** Où mène l'arrêt, s'il est déjà atteint. */
  vers: string | null;
  params: Record<string, string>;
  /** L'université à ouvrir avant d'y aller. */
  universite: string | null;
}

/** L'arrêt d'une adresse, ou `null` pour une page hors du trajet. */
export function arretDe(url: string, choix: readonly string[], ouverte: string | null): number | null {
  const [chemin, recherche] = url.split('?');
  const rang = ouverte ? choix.indexOf(ouverte) : -1;
  const demande = Number(new URLSearchParams(recherche).get('choix'));
  const voulu = demande >= 1 && demande <= RANGS.length ? demande - 1 : null;
  switch (chemin) {
    case '/profil':
      return PROFIL;
    case '/grille':
      return GRILLE;
    case '/universite':
      return arretUniversite(voulu ?? (rang >= 0 ? rang : Math.min(choix.length, RANGS.length - 1)));
    case '/correspondance':
      return rang >= 0 ? arretCours(rang) : null;
    case '/bilan':
      return BILAN;
    case '/dossier':
      return arretDossier(voulu ?? Math.max(rang, 0));
    default:
      return null;
  }
}

/** La voie du dernier choix au bilan : elle passe à côté des choix qui ne sont pas faits. */
const versBilan = (choix: number): string => `${arretCours(choix - 1)}-${BILAN}`;

/** La voie d'un arrêt au suivant, ou `null` si on n'avance pas d'un arrêt. */
export function voieEntre(de: number | null, vers: number | null, choix: number): string | null {
  if (de === null || vers === null) return null;
  // « Passer au bilan » se fait depuis le choix suivant, qu'on laisse vide : le train part du dernier choix fait.
  if (vers === BILAN) return choix > 0 && (de === arretCours(choix - 1) || de === arretUniversite(choix)) ? versBilan(choix) : null;
  // D'un dossier fini au suivant, ou du bilan au premier dossier à finir.
  if (vers > BILAN) return de >= BILAN && de < vers ? `${de}-${vers}` : null;
  return vers === de + 1 ? `${de}-${vers}` : null;
}

/** Le titre qui s'affiche à l'arrivée. */
export function titreDe(arret: number, choix: readonly Choix[]): string {
  const n = choixDe(arret);
  if (n !== null) {
    if (arret === arretUniversite(n)) return `Choisis ta ${RANGS[n]} université`;
    const nom = nomCourt(choix[n]?.nom || 'cette université');
    return arret === arretCours(n) ? `Choisis tes cours à ${nom}` : `Prépare ton dossier pour ${nom}`;
  }
  return { [PROFIL]: 'Définis ton profil', [GRILLE]: 'Coche tes cours faits et à faire', [BILAN]: 'Vérifie ton bilan' }[arret] ?? '';
}

const fini = (d: AvanceeDossier | null | undefined): boolean => !!d && d.pretes === d.total;

/** Tous les arrêts, `ici` étant celui de la page ouverte. */
export function arretsDe(a: Avancement, ici: number | null): Arret[] {
  const poly = (rang: number, titre: string, detail: string | null, vers: string): Arret => ({
    rang,
    titre,
    detail: detail ?? '',
    ligne: 'poly',
    etat: rang === ici ? 'ici' : detail === null ? 'avenir' : 'fait',
    saute: false,
    vers: detail !== null || rang === ici ? vers : null,
    params: {},
    universite: null,
  });
  const auBilan = a.bilan || (ici ?? 0) >= BILAN;
  const deux = RANGS.flatMap((rang, n): Arret[] => {
    const c = a.choix[n];
    const commun = { ligne: 'echange', saute: auBilan && !c } as const;
    const [u, k] = [arretUniversite(n), arretCours(n)];
    const credits = c && `${c.credits}${c.complet ? '' : ` sur ${CHARGE_ECHANGE.min}`} crédits`;
    return [
      {
        ...commun,
        rang: u,
        titre: `${rang} université`,
        detail: c?.nom ?? '',
        etat: u === ici ? 'ici' : c ? 'fait' : 'avenir',
        vers: c || u === ici ? '/universite' : null,
        params: c ? { fiche: c.id } : { choix: String(n + 1) },
        universite: null,
      },
      {
        ...commun,
        rang: k,
        titre: 'Ses cours',
        detail: c && c.cours > 0 ? `${c.cours} cours, ${credits}` : '',
        etat: k === ici ? 'ici' : c?.complet ? 'fait' : 'avenir',
        vers: c ? '/correspondance' : null,
        params: {},
        universite: c?.id ?? null,
      },
    ];
  });
  const dossiers = RANGS.map((_, n): Arret => {
    const [c, rang] = [a.choix[n], arretDossier(n)];
    const d = a.bilan ? c?.dossier : null;
    return {
      rang,
      titre: `${rangDe(n)} dossier${d && !fini(d) ? `, ${d.pretes} sur ${d.total}` : ''}`,
      detail: c?.nom ?? '',
      ligne: 'echange',
      etat: rang === ici ? 'ici' : fini(d) ? 'fait' : 'avenir',
      saute: auBilan && !c,
      vers: c && (rang === ici || (d && !d.ferme)) ? '/dossier' : null,
      params: {},
      universite: c?.id ?? null,
    };
  });
  const n = a.choix.length;
  return [
    poly(PROFIL, 'Profil', a.profil, '/profil'),
    poly(GRILLE, 'Tes cours', a.grille, '/grille'),
    ...deux,
    poly(BILAN, 'Bilan', a.bilan ? `${n} choix ${n > 1 ? 'prêts' : 'prêt'}` : null, '/bilan'),
    ...dossiers,
  ];
}

/** Les voies que le train a déjà parcourues. */
export function voiesFaites(a: Avancement, ici: number | null): string[] {
  const voies: string[] = [];
  const la = ici ?? 0;
  if (a.profil !== null) voies.push(`${PROFIL}-${GRILLE}`);
  RANGS.forEach((_, n) => {
    const avant = n === 0 ? GRILLE : arretCours(n - 1);
    const u = arretUniversite(n);
    if (a.choix[n] || la === u) voies.push(`${avant}-${u}`);
    if (a.choix[n]) voies.push(`${u}-${arretCours(n)}`);
  });
  if (a.choix.length > 0 && (a.bilan || la >= BILAN)) voies.push(versBilan(a.choix.length));
  // La branche d'un dossier se trace quand on y arrive, et reste une fois qu'il est fini.
  a.choix.forEach((c, n) => {
    if (a.bilan && (la === arretDossier(n) || fini(c.dossier))) voies.push(`${BILAN}-${arretDossier(n)}`);
  });
  return voies;
}
