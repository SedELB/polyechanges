import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { ComparaisonCoursHote, CoursHote, FichierCoursHotes, Source } from '../../../shared/mvp/index.js';
import type { TitresTraduits } from '../../catalogue/titres.js';
import { snapshotText } from '../../provenance/snapshotText.js';
import { lireIndex, type TextesHorsGit } from './copies.js';
import { langue, langueDe, lireFichePostech } from './descriptions.js';
import type { TextesCalcul } from './traductions.js';

/**
 * Cours des universités partenaires tels que collectés (fichier versionné `data/mvp/cours-hotes/<universite>.json`) :
 * la liste publiée (base locale, ou export « tel que publié » pour SNU), plus la description quand une page
 * officielle la publie, avec l'adresse, la date et le sha256 de la copie lue. Les fiches de cours POSTECH, qui
 * peuvent nommer des personnes, restent hors de git (décision du 15 déc. 2026) : seuls leur adresse, leur date et
 * leur sha256 sont versionnés, et `npm run donnees` relit leur texte dans les copies brutes de data/raw.
 */
const source = z.object({ url: z.string().url(), consulteLe: z.string().regex(/^\d{4}-\d{2}-\d{2}/) });

const description = z.object({
  /** Absent quand le texte n'est lu que dans la copie brute (fiches de cours POSTECH). */
  texte: z.string().min(20).optional(),
  /** Programme des séances, s'il est publié à part (fiches de cours POSTECH). */
  plan: z.string().nullable().optional(),
  /** `autre` : ni en anglais ni en français (Europe). */
  langue: z.enum(['en', 'fr', 'ko', 'zh', 'autre']),
  source: source.extend({ sha256: z.string().regex(/^[0-9a-f]{64}$/).nullable() }),
});

const cours = z.object({
  code: z.string().min(1),
  titre: z.string().min(1),
  credits: z.number().nullable(),
  heures: z.string().nullable(),
  niveau: z.enum(['premier-cycle', 'cycles-superieurs']).nullable(),
  source,
  description: description.nullable(),
  /** Au catalogue de l'université, mais absent des listes de cours donnés que le site a lues. */
  horsListe: z.literal(true).optional(),
  /** Langues d'enseignement publiées (Europe : seulement les cours donnés en anglais ou en français). */
  langues: z.array(z.enum(['en', 'fr'])).min(1).optional(),
  /** Fermé aux étudiants de bac par une règle officielle sur le code du cours (IIT Delhi, cours 5000 et 6000). */
  fermeAuBac: z.literal(true).optional(),
});

export const schemaCollecte = z.object({
  universite: z.string().regex(/^[a-z0-9-]+$/),
  cours: z.array(cours),
});

export type DescriptionCollectee = z.infer<typeof description>;
/**
 * `horsListe` peut aussi venir du catalogue (`ajouterCatalogue`).
 * `sourceHeures` : d'où viennent les heures quand elles sont prises au catalogue.
 * `pourCalcul` : la description traduite en anglais, lue par le calcul seulement (`ajouterTraductions`).
 */
export type CoursCollecte = z.infer<typeof cours> & { sourceHeures?: Source; pourCalcul?: TextesCalcul };
export type CollecteHotes = Omit<z.infer<typeof schemaCollecte>, 'cours'> & { cours: CoursCollecte[] };

export function lireCollecte(chemin: string): CollecteHotes {
  const collecte = schemaCollecte.parse(JSON.parse(readFileSync(chemin, 'utf8')));
  const codes = new Set<string>();
  for (const c of collecte.cours) {
    if (codes.has(c.code)) throw new Error(`${collecte.universite} : cours ${c.code} en double`);
    codes.add(c.code);
  }
  return collecte;
}

/** Niveau publié par la source (« undergrad » / « grad » dans la base et l'export) vers celui du contrat. */
export function niveauPublie(level: string | null | undefined): CoursCollecte['niveau'] {
  if (level === 'undergrad') return 'premier-cycle';
  if (level === 'grad') return 'cycles-superieurs';
  return null;
}

/**
 * Relit dans data/raw le texte des descriptions qui n'est pas versionné : fiches de cours POSTECH (copie brute,
 * sha256 vérifié) et descriptions nominatives (textes-hors-git.json). Sans eux, lancer `npm run cours-hotes`.
 */
export async function relireCopiesBrutes(collecte: CollecteHotes, dossier: string): Promise<CollecteHotes> {
  const index = lireIndex(dossier);
  const chemin = join(dossier, 'textes-hors-git.json');
  const textes = existsSync(chemin) ? (JSON.parse(readFileSync(chemin, 'utf8')) as TextesHorsGit) : {};
  const cours: CoursCollecte[] = [];
  for (const c of collecte.cours) {
    const d = c.description;
    if (!d || d.texte !== undefined) {
      cours.push(c);
      continue;
    }
    const ici = `${collecte.universite} ${c.code}`;
    const t = textes[ici];
    // Description nominative, ou fiche POSTECH lue en entier ailleurs : le texte est rangé dans textes-hors-git.json.
    if (t || !d.source.url.includes('/syllabusV.php')) {
      if (!t || langueDe(t.texte) !== d.langue) throw new Error(`${ici} : texte absent de ${chemin} (npm run cours-hotes)`);
      cours.push({ ...c, description: { ...d, texte: t.texte, plan: t.plan } });
      continue;
    }
    const copie = index.find((x) => x.url === d.source.url && x.sha256 === d.source.sha256);
    if (!copie) throw new Error(`${ici} : copie brute de ${d.source.url} absente de ${dossier} (npm run cours-hotes)`);
    const corps = readFileSync(join(dossier, copie.fichier));
    if (createHash('sha256').update(corps).digest('hex') !== copie.sha256) throw new Error(`${ici} : copie brute modifiée`);
    const lue = lireFichePostech(c.code, (await snapshotText(corps, copie.contentType)).flat());
    if (!lue || langue(lue.texte) !== d.langue) throw new Error(`${ici} : fiche illisible dans sa copie brute`);
    cours.push({ ...c, description: { ...d, texte: lue.texte, plan: lue.plan } });
  }
  return { ...collecte, cours };
}

export const ASIE: ReadonlySet<string> = new Set(['cn', 'hk', 'in', 'jp', 'kr', 'my', 'sg', 'th', 'tw', 'vn']);

/**
 * Sans les cours de cycles supérieurs des universités d'Asie : un étudiant de bac n'a pas le droit de les prendre (choix
 * de l'utilisateur, 23 déc. 2026). En Europe, la maîtrise reste : la 4e année de Poly s'y compare.
 */
export function sansCyclesSupAsie(collecte: CollecteHotes): CollecteHotes {
  if (!ASIE.has(collecte.universite.slice(-2))) return collecte;
  return { ...collecte, cours: collecte.cours.filter((c) => c.niveau !== 'cycles-superieurs' && !c.fermeAuBac) };
}

/** Le cours est-il comparé ? Sinon, pourquoi (contrat : `CoursHote.comparaison`). */
export function comparaison(c: CoursCollecte, cyclesSupFermes: boolean): ComparaisonCoursHote {
  if (c.fermeAuBac || (cyclesSupFermes && c.niveau === 'cycles-superieurs')) return 'cycles-superieurs-fermes';
  if (!c.description) return 'description-absente';
  if (c.pourCalcul) return 'comparee';
  if (c.description.langue === 'ko') return 'description-coreen-seulement';
  if (c.description.langue === 'zh') return 'description-chinois-seulement';
  if (c.description.langue === 'fr') return 'description-francais-seulement';
  if (c.description.langue === 'autre') return 'description-autre-langue';
  return 'comparee';
}

/**
 * Cours à sujet variable, d'après son titre publié : cours-cadre (« 특강 », « 특론 », « 특수 연구 », séminaire,
 * « Special Topics », « Special Lecture », « Topics in/of ») ou titre « Cours-cadre : sujet de la session » (SNU).
 */
const SUJET_VARIABLE = /특강|특론|특수\s?연구|세미나|special\s+(topics|lecture)|topics\s+(in|of)\b|seminar|\S\s:\s\S/i;

/**
 * La description est-elle celle du cours-cadre d'un cours à sujet variable ? Non quand elle est propre à la
 * session : fiche de cours de la section (POSTECH) ou description donnée avec le sujet du titre « … 〈sujet〉 » (KAIST).
 */
export function descriptionGenerale(c: CoursCollecte): boolean {
  if (!c.description || !SUJET_VARIABLE.test(c.titre)) return false;
  return !c.description.source.url.includes('/syllabusV.php') && !/〈.+〉/.test(c.titre);
}

/** Un cours publié sans code est gardé sous la fin de son adresse (« apprentissage-machine ») : ce n'est pas un code. */
const FIN_D_ADRESSE = /^(?=.*[a-z]{4})[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const codeAffiche = (code: string): string => (FIN_D_ADRESSE.test(code) ? 'Sans code' : code);

/** Le cours tel que le site le lit : la description n'est pas exportée, seul son lien l'est. */
export function versCoursHote(c: CoursCollecte, cyclesSupFermes: boolean, titres: TitresTraduits = new Map()): CoursHote {
  const t = titres.get(c.code);
  // Un titre publié qui a changé depuis la traduction reste affiché tel quel.
  const traduit = t?.original === c.titre ? t : null;
  return {
    id: c.code,
    code: codeAffiche(c.code),
    titre: traduit?.fr ?? c.titre,
    ...(traduit && { titreOriginal: traduit.original, ...(traduit.en && { titreAnglais: traduit.en }) }),
    credits: c.credits,
    heures: c.heures,
    ...(c.sourceHeures && { sourceHeures: c.sourceHeures }),
    lienDescription: c.description?.source.url ?? null,
    niveau: c.niveau,
    ...(c.langues && { langues: c.langues }),
    comparaison: comparaison(c, cyclesSupFermes),
    descriptionGenerale: descriptionGenerale(c),
    ...(c.pourCalcul && { descriptionTraduite: true as const }),
    source: { url: c.source.url, consulteLe: c.source.consulteLe } satisfies Source,
  };
}

export function versFichierCoursHotes(
  collecte: CollecteHotes,
  cyclesSupFermes: boolean,
  titres: TitresTraduits = new Map(),
): FichierCoursHotes {
  return { universite: collecte.universite, cours: collecte.cours.map((c) => versCoursHote(c, cyclesSupFermes, titres)) };
}
