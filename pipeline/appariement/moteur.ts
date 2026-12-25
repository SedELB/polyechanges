/**
 * Le moteur appris : ce que `npm run banc` écrit dans `data/appariement/modele.json`, et ce qu'on en tire pour une paire.
 *
 * La probabilité répond à une seule question : « des juges qui liraient les deux descriptions diraient-ils équivalence
 * moyenne ou élevée ? » Ce n'est ni un pourcentage de contenu commun, ni un avis de Poly : seule Poly reconnaît un cours.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { probabilite, type Modele } from './modele.js';
import { SIGNAUX, signauxDe, type Tableau } from './signaux.js';

export const MODELE = 'data/appariement/modele.json';

const modele = z.strictObject({
  signaux: z.array(z.string()),
  moyennes: z.array(z.number()),
  ecarts: z.array(z.number().positive()),
  poids: z.array(z.number()),
  biais: z.number(),
});

const schema = z.strictObject({
  methode: z.string(),
  entraineLe: z.iso.date(),
  /** Taille du corpus au moment de l'entraînement : s'il change, relancer `npm run banc`. */
  corpus: z.strictObject({ poly: z.number(), hotes: z.number(), paires: z.number(), bonnes: z.number() }),
  pertinence: modele,
  /**
   * Tirés des paires lues, jamais choisis à l'œil (`seuils` dans `banc.ts`) : `forte`, on se trompe aussi peu qu'un juge face à
   * l'autre ; `probable`, plus de chances que non ; `possible`, en dessous il ne reste que 5 % des bonnes paires.
   */
  seuils: z.strictObject({ forte: z.number(), probable: z.number(), possible: z.number() }),
  notions: z.strictObject({ ecrite: modele, evoquee: modele }),
});

export type Moteur = z.infer<typeof schema>;

export function lireMoteur(chemin = MODELE): Moteur {
  const m = schema.parse(JSON.parse(readFileSync(chemin, 'utf8')));
  if (m.pertinence.signaux.join() !== SIGNAUX.join()) throw new Error(`${chemin} : les signaux ont changé, relancer npm run banc`);
  return m;
}

export const probabiliteDe = (m: Moteur, t: Tableau, p: number, h: number): number => probabilite(m.pertinence, signauxDe(t, p, h));

/**
 * `ecrite` : le cours nomme la notion ; `evoquee` : il en parle en partie, ou par un mot plus large ; `non-mentionnee` : son
 * texte n'en dit rien, ce qui ne prouve pas que le cours ne la couvre pas.
 */
export type EtatNotion = 'ecrite' | 'evoquee' | 'non-mentionnee';

export const SIGNAUX_NOTION = ['sens', 'mots'];

export function etatNotion(notions: { ecrite: Modele; evoquee: Modele }, sens: number, parMots: number): EtatNotion {
  if (probabilite(notions.ecrite, [sens, parMots]) >= 0.5) return 'ecrite';
  return probabilite(notions.evoquee, [sens, parMots]) >= 0.5 ? 'evoquee' : 'non-mentionnee';
}

/** L'état de chaque notion d'un cours de Poly dans un cours ; `debut` et `fin` : les rangs de ses notions dans le tableau. */
export const etatsNotions = (m: Moteur, t: Tableau, debut: number, fin: number, h: number): EtatNotion[] =>
  Array.from({ length: fin - debut }, (_, i) => {
    const k = (debut + i) * t.hotes + h;
    return etatNotion(m.notions, t.notionsSens[k], t.notionsMots[k]);
  });
