/**
 * Un lecteur par université : `universites/<identifiant>.ts`, qui exporte par défaut un `LecteurOffre`. Il dit quelle page
 * officielle est lue, qui a le droit de prendre ces cours, et ce qui manque. Rien n'est déduit : ce que l'université ne
 * publie pas reste vide. `npm run lire-offre -- <identifiant>` le lance et contrôle le résultat.
 */
import { join } from 'node:path';
import { createPoliteFetcher, type PoliteFetcherJson } from '../fetch/politeFetch.js';
import { copieDe } from '../mvp/partenaires/copies.js';
import type { CoursOffre, FichierOffre } from './modele.js';

export type { CoursOffre } from './modele.js';
export { snapshotText } from '../provenance/snapshotText.js';

/** Une page officielle, telle que reçue ; la copie reste dans data/raw, hors de git. */
export interface PageLue {
  url: string;
  /** Décodé selon le jeu de caractères de la page. */
  texte: string;
  corps: Buffer;
  type: string;
  consulteLe: string;
}

/** Chaque page n'est téléchargée qu'une fois, poliment : robots.txt respecté, une à la fois, avec une pause. */
export interface Acces {
  lire(url: string): Promise<PageLue>;
  /** Envoie un formulaire, comme le fait la page. */
  envoyer(url: string, champs: Record<string, string>): Promise<PageLue>;
  /** Envoie une requête JSON, comme le fait la page. */
  demander(url: string, corps: unknown): Promise<PageLue>;
  /** Ouvre la page qui donne la session (témoin), juste avant le premier téléchargement ; elle n'est pas gardée. */
  ouvrir(url: string): void;
  /** Les cours viennent du corpus, déjà téléchargé : la date de sa copie la plus récente compte aussi. */
  dater(consulteLe: string): void;
}

/** Une phrase officielle, mot pour mot, et sa page. « […] » marque un passage retiré. La commande vérifie qu'elle y est. */
export interface Phrase {
  texte: string;
  url: string;
}

export interface UniversiteOffre {
  /** Identifiant, le même que le nom du fichier. */
  universite: string;
  /** La page qu'un étudiant peut ouvrir : le site en donne le lien. */
  page: string;
  /** Qui, parmi les étudiants en échange, a le droit de prendre ces cours ; `null` si l'université ne l'écrit pas. */
  regle: Phrase | null;
  /** Ce qui dit la langue des cours, quand la liste ne la donne pas cours par cours. */
  langue?: Phrase;
  /**
   * L'université ne publie pas la liste des cours ouverts aux échanges : `{}`, ou les années du catalogue. Ses cours viennent
   * de `coursDuCatalogue`, sans session (`sessions: []`), et le site écrit que leur ouverture n'est pas confirmée.
   */
  catalogue?: NonNullable<FichierOffre['catalogue']>;
  /** Ce qui a été lu et comment, en une à trois phrases en français. */
  portee: string;
  /** Ce qui manque ou reste incertain, en une à trois phrases en français. */
  manque: string;
  /** Un étudiant de bac en échange peut-il prendre ce cours ? C'est ce que le site propose. */
  ouvert(cours: CoursOffre): boolean;
}

export interface LecteurOffre extends UniversiteOffre {
  /** « 2026-3 » : automne 2026 ; « 2027-1 » : printemps 2027 ; « 2026-2027 » : l'année, sans dire quand le cours se donne. */
  sessions: string[];
  /** Attente entre deux pages, en millisecondes (1 500 par défaut). */
  delaiMs?: number;
  entetes?: Record<string, string>;
  /** Une entrée par cours et par session, ou par groupe : `reunir` les rassemble. */
  collecter(acces: Acces): Promise<CoursOffre[]>;
}

export const estLecteur = (u: UniversiteOffre | undefined): u is LecteurOffre => u !== undefined && 'collecter' in u;

/** Texte sans espaces en double, ni insécables, ni invisibles. */
export const net = (t: string): string => t.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();

/** « 3 », « 3.0 », « 7,5 » ; `null` si ce n'est pas un nombre publié. */
export function nombre(t: string | null | undefined): number | null {
  const n = Number(net(t ?? '').replace(',', '.'));
  return net(t ?? '') !== '' && Number.isFinite(n) ? n : null;
}

/** Un cours dont seuls les champs publiés sont donnés ; les autres restent vides. */
export function coursOffert(c: Pick<CoursOffre, 'id' | 'titre' | 'departement' | 'niveau' | 'sessions'> & Partial<CoursOffre>): CoursOffre {
  const { francais, ...reste } = c;
  const titre = net(c.titre);
  return {
    deuxCycles: false,
    type: null,
    credits: null,
    heures: [0, 0],
    anglais: false,
    ...reste,
    id: net(c.id),
    titre,
    titreOriginal: net(c.titreOriginal ?? '') || titre,
    departement: net(c.departement),
    ...(francais && { francais }),
  };
}

const ordre = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Réunit les groupes et les sessions d'un même code. Le dernier titre lu l'emporte (la session la plus récente, si le lecteur
 * les donne dans l'ordre) ; un code donné aux deux cycles est ouvert aux deux ; une valeur absente ne remplace jamais une valeur publiée.
 */
export function reunir(lus: readonly CoursOffre[]): CoursOffre[] {
  const parId = new Map<string, CoursOffre>();
  for (const c of lus) {
    const avant = parId.get(c.id);
    if (!avant) {
      parId.set(c.id, c);
      continue;
    }
    const francais = c.francais ?? avant.francais;
    parId.set(c.id, {
      ...c,
      departement: avant.departement,
      niveau: c.niveau === avant.niveau ? c.niveau : 'premier-cycle',
      deuxCycles: c.deuxCycles || avant.deuxCycles || c.niveau !== avant.niveau,
      type: avant.type ?? c.type,
      credits: c.credits ?? avant.credits,
      heures: c.heures.some(Boolean) ? c.heures : avant.heures,
      sessions: [...new Set([...avant.sessions, ...c.sessions])].sort(),
      anglais: c.anglais || avant.anglais,
      ...(francais && { francais }),
    });
  }
  return [...parId.values()].sort((a, b) => ordre(a.id, b.id));
}

function decoder(corps: Buffer, type: string): string {
  const debut = corps.subarray(0, 3000).toString('latin1');
  const jeu = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(debut)?.[1] ?? 'utf-8';
  try {
    return new TextDecoder(jeu).decode(corps);
  } catch {
    return corps.toString('utf8');
  }
}

/** Les pages d'une université. `horsLigne` : seulement celles déjà gardées sur ce poste. */
export function accesOfficiel(universite: string, { delaiMs = 1500, entetes }: Pick<LecteurOffre, 'delaiMs' | 'entetes'> = {}, horsLigne = false): Acces & { derniere(): string } {
  const dossier = join('data/raw/offre', universite);
  const fetcher = createPoliteFetcher({ minDelayMs: delaiMs, timeoutMs: 120_000, temoins: true, ...(entetes && { entetes }) });
  let accueil: string | null = null;
  let derniere = '';
  const garder = async (cle: string, url: string, telecharger: (f: PoliteFetcherJson) => ReturnType<PoliteFetcherJson['get']>): Promise<PageLue> => {
    const poli = {
      get: async () => {
        if (accueil) {
          const page = accueil;
          accueil = null;
          await fetcher.get(page);
        }
        return telecharger(fetcher);
      },
      post: () => Promise.reject(new Error('inutilisé')),
    };
    const { copie, corps } = await copieDe(cle, dossier, horsLigne ? null : poli);
    if (copie.consulteLe > derniere) derniere = copie.consulteLe;
    return { url, corps, type: copie.contentType, texte: /pdf|spreadsheet|excel/i.test(copie.contentType) ? '' : decoder(corps, copie.contentType), consulteLe: copie.consulteLe };
  };
  return {
    lire: (url) => garder(url, url, (f) => f.get(url)),
    envoyer: (url, champs) => garder(`${url}#${new URLSearchParams(champs).toString()}`, url, (f) => f.post(url, champs)),
    demander: (url, corps) => garder(`${url}#${JSON.stringify(corps)}`, url, (f) => f.postJson(url, corps)),
    ouvrir: (url) => {
      accueil = url;
    },
    dater: (consulteLe) => {
      if (consulteLe > derniere) derniere = consulteLe;
    },
    derniere: () => derniere,
  };
}
