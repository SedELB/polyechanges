/**
 * Règles officielles de Poly sur les cours d'un échange, avec leur source. Partagées par le pipeline (cours comparés)
 * et par le site (cours qu'on peut cocher « À faire en échange », avertissement de charge).
 */
import type { TexteSource } from './contrat.js';

/** Guide pour les contrats d'études hors Québec (Registrariat, rév. 09-2026), page 2. */
export const REGLE_JAMAIS_AU_CONTRAT: TexteSource = {
  texte:
    'En aucun cas le cours SSH3501 Éthique appliquée à l’ingénierie et les cours de Communication écrite et orale (cours de 1 crédit associés aux 3e projets) ne peuvent faire partie du contrat d’études hors Québec.',
  source: {
    url: 'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_guide.pdf?a=true&guest=true',
    consulteLe: '2026-11-25',
  },
};

/** Charge d'un trimestre d'échange au baccalauréat, et l'extrait du site étudiant de Poly qui la donne. */
export const CHARGE_ECHANGE: { min: number; max: number } & TexteSource = {
  min: 12,
  max: 15,
  texte: 'entre 12 et 15 crédits au baccalauréat',
  source: {
    url: 'https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation',
    consulteLe: '2026-11-25',
  },
};

/** Ce qui suit le Bilan : la démarche officielle, citée du site étudiant de Poly. */
export const PROCHAINE_DEMARCHE: TexteSource = {
  texte: 'Vous devez compléter un contrat d’études pour chacun de vos choix de destination.',
  source: {
    url: 'https://etudiant.polymtl.ca/echanges-internationaux/3-preparer-la-demande-de-participation',
    consulteLe: '2026-11-25',
  },
};

/** Qui décide des équivalences. */
export const QUI_DECIDE: TexteSource = {
  texte: 'Les équivalences seront traitées par le registrariat',
  source: { url: 'https://etudiant.polymtl.ca/echanges-internationaux/5-revenir-dechange', consulteLe: '2026-11-25' },
};

interface CoursAVerifier {
  sigle: string;
  titre: string;
  credits: number | null;
  sansDescription?: true;
}

/** Cours que le Registrariat exclut de tout contrat d'études hors Québec (`REGLE_JAMAIS_AU_CONTRAT`). */
export function jamaisAuContrat(c: CoursAVerifier): boolean {
  return c.sigle === 'SSH3501' || (c.credits === 1 && /^communic\S* écrite et orale/i.test(c.titre));
}

/** Pourquoi un cours de Poly n'est comparé à aucun cours d'accueil. */
export type RaisonNonCompare = 'jamais-au-contrat' | 'projet-ou-stage' | 'sans-credit' | 'sans-description';

export const LIBELLES_NON_COMPARE: Record<RaisonNonCompare, string> = {
  'jamais-au-contrat': 'Jamais admissible au contrat d’études',
  'projet-ou-stage': 'Projet ou stage : non comparé',
  'sans-credit': 'Aucun crédit : non comparé',
  'sans-description': 'Description Non disponible sur la page du programme : non comparé',
};

/** Raison de ne pas comparer un cours de Poly, ou `null` s'il se compare. */
export function raisonNonCompare(c: CoursAVerifier): RaisonNonCompare | null {
  if (jamaisAuContrat(c)) return 'jamais-au-contrat';
  if (/\b(projet\b|proj\.|stage\b)/i.test(c.titre)) return 'projet-ou-stage';
  if (c.credits === 0) return 'sans-credit';
  if (c.sansDescription) return 'sans-description';
  return null;
}
