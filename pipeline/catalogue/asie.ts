import { UNIVERSITES_LUES, UNIVERSITES_REPRISES } from '../mvp/config.js';
import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import { type Collecteur, coursLu, net, ouNul } from './commun.js';
import { horsCatalogue } from './horsCatalogue.js';
import type { CoursLu } from './modele.js';

/**
 * Universités d'Asie hors Corée : leurs cours donnés en anglais sont déjà lus dans `data/mvp/cours-hotes`
 * (`npm run cours-repris`, `npm run lire-asie`). Le catalogue les reprend sans rien télécharger.
 */
export const UNIVERSITES_ASIE = [...UNIVERSITES_REPRISES, ...UNIVERSITES_LUES] as const;
type Universite = (typeof UNIVERSITES_ASIE)[number];

/**
 * Le département, d'après le début du code ou la page qui liste le cours. Un code qui ne le dit pas donne `autre`
 * (Doshisha, Nagoya, Tohoku, et les numéros de Tongji).
 */
const DEPARTEMENTS: Readonly<Record<Universite, readonly (readonly [RegExp, CoursLu['departement']])[]>> = {
  'cityu-hk': [[/^CS/, 'informatique']],
  'doshisha-jp': [],
  'nagoya-jp': [],
  'ncku-tw': [[/^F7/, 'informatique'], [/^E2/, 'genie-electrique'], [/^C1/, 'mathematiques']],
  'ntu-tw': [[/^CSIE/, 'informatique'], [/^EE/, 'genie-electrique'], [/^MATH/, 'mathematiques']],
  'ntust-tw': [[/^CS/, 'informatique'], [/^E[ET]/, 'genie-electrique']],
  'nycu-tw': [[/^CS/, 'informatique'], [/^EE/, 'genie-electrique'], [/^SCMA/, 'mathematiques']],
  'sciencetokyo-jp': [[/^CSC/, 'informatique'], [/^EEE/, 'genie-electrique'], [/^MTH/, 'mathematiques']],
  'sjtu-cn': [[/^(CS|DS)/, 'informatique'], [/^ECE/, 'genie-electrique'], [/^MATH/, 'mathematiques']],
  'tohoku-jp': [],
  'tongji-cn': [[/^CST/, 'informatique']],
  'nanyang-technological-university-sg': [[/^SC/, 'informatique'], [/^(EE|IE|IM)/, 'genie-electrique'], [/^MH/, 'mathematiques']],
  // Pages du seul département ou de la seule faculté d'informatique.
  'singapore-university-of-technology-and-design-sg': [[/^/, 'informatique']],
  'indian-institute-of-technology-guwahati-iit-guwahati-in': [[/^/, 'informatique']],
  'indian-institute-of-technology-bombay-iit-bombay-in': [[/^/, 'informatique']],
  'universiti-malaya-um-my': [[/^/, 'informatique']],
  'universiti-teknologi-malaysia-utm-my': [[/^/, 'informatique']],
  'indian-institute-of-technology-delhi-iit-delhi-in': [[/^CO/, 'informatique'], [/^EL/, 'genie-electrique'], [/^MT/, 'mathematiques']],
  // Bulletin du département de génie électrique, qui contient les cours de deux autres départements.
  'chulalongkorn-university-th': [[/^2190/, 'informatique'], [/^2301/, 'mathematiques'], [/^/, 'genie-electrique']],
  'vinuniversity-vn': [[/^COMP/, 'informatique'], [/^ELEC/, 'genie-electrique'], [/^MATH/, 'mathematiques']],
};

export const departementDe = (universite: Universite, code: string): CoursLu['departement'] =>
  DEPARTEMENTS[universite].find(([debut]) => debut.test(code))?.[1] ?? 'autre';

/** « 3 h de cours, 1 h de travaux dirigés et 2 h de laboratoire par semaine », écrit par nos lecteurs. */
export function heuresDe(texte: string | null): CoursLu['heures'] {
  if (texte === null) return null;
  const de = (nom: string): number => Number((new RegExp(`(\\d+(?:,\\d+)?) h de ${nom}`).exec(texte)?.[1] ?? '0').replace(',', '.'));
  const travauxDiriges = de('travaux dirigés');
  return { cours: de('cours'), laboratoire: de('laboratoire'), ...(travauxDiriges > 0 && { travauxDiriges }) };
}

export const collecterAsie =
  (universite: Universite): Collecteur =>
  async () =>
    lireCollecte(`data/mvp/cours-hotes/${universite}.json`)
      .cours.filter((h) => !horsCatalogue(universite).has(h.code))
      .map((h) => {
        // Pas de texte : il nomme une personne, ou vient d'une fiche d'enseignant, et reste hors du dépôt.
        const description = ouNul(h.description?.texte);
        return coursLu({
          universite,
          departement: departementDe(universite, h.code),
          code: h.code,
          niveau: h.niveau,
          titre: net(h.titre),
          description,
          ...(description && h.description?.langue === 'zh' && { langueDescription: 'zh' as const }),
          credits: h.credits || null,
          heures: heuresDe(h.heures),
          source: { ...h.source, sha256: null },
          sourceDescription: description && h.description ? { ...h.description.source } : null,
        });
      })
      .sort((a, b) => (a._id < b._id ? -1 : 1));
