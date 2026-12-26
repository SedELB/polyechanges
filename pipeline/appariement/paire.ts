/** Une paire analysée de bout en bout : les nombres du tableau, les règles d'`analyse.ts` et les phrases du cours. */
import { cosine } from '../criterion/content.js';
import { AVERTISSEMENT, categorie, confiance, dimensions, passageDe, type Categorie, type Confiance, type Dimension, type NotionAnalysee } from './analyse.js';
import { comparerCharge, type SystemeCredits } from './charge.js';
import type { CorpusNote } from './corpus.js';
import { etatsNotions, probabiliteDe, type Moteur } from './moteur.js';
import { signauxDe } from './signaux.js';

export interface Analyse {
  sigle: string;
  universite: string;
  cours: string;
  titre: string;
  lien: string;
  /** Chance que des juges disent « moyenne » ou « élevée ». */
  probabilite: number;
  categorie: Categorie;
  confiance: Confiance;
  dimensions: Dimension[];
  notions: NotionAnalysee[];
  avertissement: string;
}

export async function analyserPaire(
  c: CorpusNote,
  moteur: Moteur,
  p: number,
  h: number,
  { avis = [], obstacles = [], systeme }: { avis?: readonly number[]; obstacles?: readonly string[]; systeme: SystemeCredits },
): Promise<Analyse> {
  const { poly, hotes, ressemblances: r, tableau: t } = c;
  const hote = hotes[h];
  const passages = [...new Set([...r.passages[h], hote.titre])];
  const vecteurs = await c.embedder.embed(passages, 'passage');
  const etats = etatsNotions(moteur, t, r.debut[p], r.debut[p + 1], h);
  const notions = poly[p].notions.map((n, i): NotionAnalysee => {
    const v = r.vecteursNotions[r.debut[p] + i];
    return { id: n.id, fr: n.fr, etat: etats[i], passage: etats[i] === 'non-mentionnee' ? null : passageDe(n.en, passages, vecteurs.map((w) => cosine(v, w))) };
  });
  const lue = { probabilite: probabiliteDe(moteur, t, p, h), obstacles, longueur: hote.textes.description.length + (hote.textes.plan ?? '').length, avis };
  const charge = comparerCharge(poly[p].charge, hote.charge, systeme, c.critere.params.polyWeeks);
  return {
    sigle: poly[p].sigle,
    universite: hote.universite,
    cours: hote.id,
    titre: hote.publie.titre,
    lien: hote.lien,
    probabilite: lue.probabilite,
    categorie: categorie(lue, moteur.seuils),
    confiance: confiance(lue, moteur.seuils),
    dimensions: dimensions(moteur.pertinence, signauxDe(t, p, h), notions, { ...hote.textes, charge: hote.charge, niveau: hote.niveau, langues: hote.langues }, charge),
    notions,
    avertissement: AVERTISSEMENT,
  };
}
