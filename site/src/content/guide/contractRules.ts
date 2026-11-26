import type { Provenance } from '../../../../shared/types';

/*
 * Règles du Guide pour les contrats d'études hors Québec (PDF du Registrariat, lié depuis la page « 3. Préparer la
 * demande de participation » du site étudiant). Copie locale hors git : data/raw/_recherche/guide-contrats/
 * (contrat_etudes_hors_qc_guide.pdf, texte extrait par `pdftotext -enc UTF-8 -layout` 4.00 dans guide.txt).
 * contractRules.test.ts retrouve chaque extrait à sa page et à sa ligne quand la copie est là.
 */

export const CONTRACT_GUIDE_URL =
  'https://share.polymtl.ca/alfresco/service/api/path/content;cm:content/workspace/SpacesStore/Company%20Home/Sites/registrariat-usagegrandpublic/documentLibrary/formulaires_procedures/multiples/contrat_etudes_hors_qc_guide.pdf?a=true&guest=true';

export const CONTRACT_GUIDE_COPY = {
  pdf: 'data/raw/_recherche/guide-contrats/contrat_etudes_hors_qc_guide.pdf',
  text: 'data/raw/_recherche/guide-contrats/guide.txt',
};

const source = (page: number, line: number, quote: string): Provenance => ({
  url: CONTRACT_GUIDE_URL,
  retrievedAt: '2026-11-25T16:00:00Z',
  sha256: '575ff493c1770c0ad486110fd5ec3f8cff0251fb7f2847688b824da069bc952c',
  locator: { page, line },
  quote,
});

/** Code d'un cours d'orientation personnalisée : « ING » est à remplacer par le sigle du programme. */
export const ORIENTATION_CODE_RULE = {
  text: 'Dans « ING500x », « ING » est à remplacer par le sigle de votre programme et « x » par le nombre de crédits Poly. Le site ne devine pas ce sigle : confirmez le code avec la personne coordonnatrice des échanges de votre département.',
  provenance: source(2, 69, 'où le « ING » sera remplacé par le sigle du'),
};

/** Cours qui ne figurent jamais au contrat : l'outil ne les compare pas (pipeline/poly/eligibility.ts). */
export const NEVER_IN_CONTRACT_RULE = {
  text: 'SSH3501 Éthique appliquée à l’ingénierie et les cours de Communication écrite et orale de 1 crédit ne figurent jamais au contrat d’études hors Québec : l’outil ne les compare pas.',
  provenance: source(2, 65, 'En aucun cas le cours SSH3501 Éthique appliquée à l’ingénierie'),
};
