/**
 * Ce que le site montre pour expliquer une équivalence : les notions du cours de Poly trouvées dans l'autre cours, celles
 * à vérifier, et si le calcul soutient l'avis des juges. Une notion non trouvée n'est jamais dite absente : sur les paires
 * étiquetées, elle est là, au moins en partie, dans près d'un cas sur deux (`BANC.md`).
 */
import type { JugementRelecture, NotionCours, NotionVue } from '../../shared/mvp/index.js';
import { confiance } from './analyse.js';
import { GAIN } from './exemples.js';
import type { EtatNotion, Moteur } from './moteur.js';

/** Mots de liaison, et mots trop généraux pour reconnaître une notion. */
const VIDES = 'de des du la le les et ou a au aux en un une par pour avec sur dans d l algorithme structure methode base modele analyse gestion conception developpement logiciel systeme donnee programmation introduction notion';

const sansAccents = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const singulier = (m: string): string => m.replace(/[sx]$/, '');
const vides = new Set(VIDES.split(' ').map(singulier));
const mots = (t: string): Set<string> => new Set((sansAccents(t).match(/[a-z0-9+#]+/g) ?? []).map(singulier).filter((m) => !vides.has(m)));

const ANNONCE = /\bmanqu\w*|\bsans\b/;
const MANQUE = /\bmanqu|\babsent|non (?:mentionn|couvert|explicit|abord|trait)|\bsans\b|n['’]apparai|\bpas \w|\bpeu \w/;

/** Coupe chaque proposition entre ce que les juges disent couvert et ce qu'ils disent manquant. */
function partager(phrase: string): { couvert: string[]; manquant: string[] } {
  const [couvert, manquant]: [string[], string[]] = [[], []];
  for (const p of sansAccents(phrase).replace(/avec (et|ou) sans/g, 'avec').split(/[;:.]| mais /)) {
    if (!MANQUE.test(p)) {
      couvert.push(p);
      continue;
    }
    // « Tri couvert, sans graphes » : seul ce qui suit l'annonce manque ; « graphes absents » : toute la proposition.
    const ou = ANNONCE.exec(p)?.index ?? 0;
    couvert.push(p.slice(0, ou));
    manquant.push(...p.slice(ou).split(/,| et | ou /));
  }
  return { couvert, manquant };
}

/** Au moins la moitié des mots de la notion, et deux si elle en a deux. */
function nomme(morceaux: readonly Set<string>[], notion: ReadonlySet<string>): boolean {
  return notion.size > 0 && morceaux.some((m) => {
    const communs = [...notion].filter((x) => m.has(x)).length;
    return communs >= Math.min(notion.size, 2) && communs / notion.size >= 0.5;
  });
}

/** Pour chaque notion : dite couverte, dite manquante, ou `null` si la phrase ne la nomme pas. */
export function lirePhrase(phrase: string, notions: readonly string[]): (boolean | null)[] {
  const { couvert, manquant } = partager(phrase);
  const [oui, non] = [couvert.map(mots), manquant.map(mots)];
  return notions.map((n) => {
    const siens = mots(n);
    if (nomme(non, siens)) return false;
    return nomme(oui, siens) ? true : null;
  });
}

export interface PaireExpliquee {
  etats: readonly EtatNotion[];
  notions: readonly NotionCours[];
  relecture: { jugement: JugementRelecture; raison: string };
  probabilite: number;
  longueur: number;
}

/** La phrase des juges est écrite juste au-dessus des notions : elle passe devant le moteur, qui ne doit pas la contredire. */
export function raisonsDe({ etats, notions, relecture, probabilite, longueur }: PaireExpliquee, seuils: Moteur['seuils']): { notions: NotionVue[]; moinsSur?: true } {
  const dites = lirePhrase(relecture.raison, notions.map((n) => n.libelle));
  const gain = GAIN[relecture.jugement];
  const moinsSur = gain >= GAIN.moyenne && confiance({ probabilite, longueur, avis: [gain] }, seuils) === 'basse';
  return { notions: notions.map((n, i) => ({ ...n, trouvee: dites[i] ?? etats[i] === 'ecrite' })), ...(moinsSur && { moinsSur }) };
}
