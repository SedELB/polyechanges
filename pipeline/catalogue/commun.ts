import type { CollecteHotes } from '../mvp/partenaires/coursHotes.js';
import type { CoursLu } from './modele.js';

/** Une page officielle telle que reçue. */
export interface Page {
  url: string;
  corps: Buffer;
  contentType: string;
  consulteLe: string;
  sha256: string;
}
export type LirePage = (url: string) => Promise<Page>;
/** Lit tous les cours d'une université. */
export type Collecteur = (lire: LirePage) => Promise<CoursLu[]>;

export const net = (t: string): string => t.replace(/\s+/g, ' ').trim();
export const HANGUL = /\p{Script=Hangul}/u;
/** Une description utile : au moins quelques mots, pas un simple point. */
export const ouNul = (t: string | undefined): string | null => (t && net(t).length >= 20 ? net(t) : null);
export const sourceDe = (p: Page): CoursLu['source'] => ({ url: p.url, consulteLe: p.consulteLe, sha256: p.sha256 });

type Requis = 'universite' | 'departement' | 'code' | 'niveau' | 'titre' | 'source';
/** Un cours lu : ce que la page ne publie pas reste vide. */
export function coursLu(c: Pick<CoursLu, Requis> & Partial<CoursLu>): CoursLu {
  return {
    _id: `${c.universite}:${c.code}`,
    autresCodes: [],
    titreAnglais: null,
    description: null,
    credits: null,
    heures: null,
    type: null,
    sessions: null,
    domainesPublies: [],
    prealables: [],
    recommandes: [],
    sourceDescription: null,
    ...c,
  };
}

/** « 3-0-3 », « 3:0:3 » : heures de cours, heures de laboratoire, crédits. Autre forme : rien n'est publié. */
export function chargeDe(t: string): Pick<CoursLu, 'heures' | 'credits'> {
  const m = /^(\d+(?:\.\d+)?)[:-](\d+(?:\.\d+)?)[:-](\d+(?:\.\d+)?)/.exec(t.replace(/\s/g, ''));
  if (!m) return { heures: null, credits: null };
  return { heures: { cours: Number(m[1]), laboratoire: Number(m[2]) }, credits: Number(m[3]) || null };
}

/** Un code lu deux fois : garde l'exemplaire dont la description est la plus longue. */
export function sansDoublons(lus: readonly CoursLu[]): CoursLu[] {
  const parId = new Map<string, CoursLu>();
  for (const c of lus) {
    const deja = parId.get(c._id);
    if (!deja || (c.description?.length ?? 0) > (deja.description?.length ?? 0)) parId.set(c._id, c);
  }
  return [...parId.values()].sort((a, b) => (a._id < b._id ? -1 : 1));
}

const memeTitre = (a: string, b: string) => a.replace(/\s/g, '') === b.replace(/\s/g, '');

/**
 * Complète les pages des départements avec les cours que le site compare déjà (listes d'échange et de session :
 * `data/mvp/cours-hotes`). Un cours absent des pages est ajouté. Un titre coréen de session, plus précis
 * (« 그래픽스특강 : 컴퓨테이셔널 이미징 »), remplace le titre général, et l'anglais général ne lui correspond plus.
 * `departementDe` rend `null` pour un cours hors du catalogue (maths de Korea University et de POSTECH).
 */
export function completer(lus: CoursLu[], collecte: CollecteHotes, departementDe: (code: string) => CoursLu['departement'] | null): CoursLu[] {
  const parCode = new Map(lus.flatMap((c) => [c.code, ...c.autresCodes].map((code) => [code, c] as const)));
  const ajoutes: CoursLu[] = [];
  for (const h of collecte.cours) {
    const sourceDescription = h.description ? { ...h.description.source } : null;
    // Pas de texte : il vient d'une fiche d'enseignant, gardée hors du dépôt.
    const description = ouNul(h.description?.texte ?? undefined);
    const c = parCode.get(h.code);
    if (!c) {
      const departement = departementDe(h.code);
      if (!departement) continue;
      ajoutes.push(
        coursLu({
          universite: collecte.universite,
          departement,
          code: h.code,
          niveau: h.niveau,
          titre: net(h.titre),
          description,
          credits: h.credits,
          source: { ...h.source, sha256: null },
          sourceDescription: description ? sourceDescription : null,
        }),
      );
      continue;
    }
    if (HANGUL.test(h.titre) && c.code === h.code && !memeTitre(c.titre, h.titre)) {
      // Même cours, titre coréen que la page n'avait pas : le titre anglais de la page reste officiel.
      c.titreAnglais = HANGUL.test(c.titre) || h.titre.includes(' : ') ? null : c.titre;
      c.titre = net(h.titre);
    }
    c.credits ??= h.credits;
    if (c.description === null && description) {
      c.description = description;
      c.sourceDescription = sourceDescription;
    }
  }
  return sansDoublons([...lus, ...ajoutes]);
}
