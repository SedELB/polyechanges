/**
 * Les signaux d'une paire (cours de Poly, cours d'une université), lus par la régression de `modele.ts`. Ce que chacun
 * apporte est mesuré à chaque `npm run banc` (`data/appariement/BANC.md`). BM25 n'ajoute presque rien à côté des autres, mais
 * c'est lui, avec le sujet et le titre, qui fonde les trois signaux de contexte.
 *
 * Aucun ne vient des crédits, du niveau ou de la langue : ils ne disent rien du contenu et se vérifient à part (`charge.ts`).
 */
import type { Embedder } from '../criterion/embedder.js';
import { indexer, noterMots, rarete } from './bm25.js';
import { mots } from './mots.js';
import type { Ressemblances, TextesCours } from './ressemblances.js';
import { produit, versMatrice } from './vecteurs.js';

export const SIGNAUX = ['notionsSens', 'notionsMots', 'sujet', 'titre', 'mots', 'margePoly', 'rangPoly', 'margeUniversite'] as const;
export type Signal = (typeof SIGNAUX)[number];

export const LIBELLES_SIGNAUX: Record<Signal, string> = {
  notionsSens: 'Notions retrouvées par le sens (les notions rares comptent plus)',
  notionsMots: 'Notions retrouvées par leurs mots (les mots rares comptent plus)',
  sujet: 'Ressemblance des deux cours entiers',
  titre: 'Ressemblance des titres',
  mots: 'Recherche par mots BM25',
  margePoly: 'Avance sur l’autre cours de Poly qui ressemble le plus à ce cours',
  rangPoly: 'Nombre de cours de Poly qui ressemblent plus à ce cours',
  margeUniversite: 'Avance sur l’autre cours de cette université qui ressemble le plus',
};

export interface PolyLu {
  sigle: string;
  /** Titre anglais (traduit par une IA, pour le calcul seulement : `titres-poly-en.json`). */
  titre: string;
  notions: readonly { id: string; fr: string; en: string }[];
}

export interface HoteLu {
  universite: string;
  id: string;
  /** Titre anglais : celui du catalogue s'il y en a un, sinon celui que lit le critère. */
  titre: string;
  /** Textes anglais lus par le critère. */
  textes: TextesCours;
}

export interface Tableau {
  /** Signaux de la paire (p, h), à partir de `(p * hotes + h) * SIGNAUX.length`. */
  valeurs: Float32Array;
  hotes: number;
  /** Par notion et par cours (`n * hotes + h`) : meilleur cosinus, et part des mots de la notion présents dans le cours. */
  notionsSens: Float32Array;
  notionsMots: Float32Array;
}

export const signauxDe = (t: Tableau, p: number, h: number): Float32Array =>
  t.valeurs.subarray((p * t.hotes + h) * SIGNAUX.length, (p * t.hotes + h + 1) * SIGNAUX.length);

/** Le seuil du critère gelé, adouci : 0,55 compte à moitié, 0,61 aux trois quarts, 0,49 au quart. */
const douceur = (cosinus: number): number => 1 / (1 + Math.exp(-(cosinus - 0.55) / 0.06));
const SEUIL_CRITERE = 0.55;
/** Au-delà de trois écarts types, une avance ne dit rien de plus. */
const borner = (x: number): number => Math.max(-3, Math.min(3, x));

export async function calculerSignaux(poly: readonly PolyLu[], hotes: readonly HoteLu[], r: Ressemblances, embedder: Pick<Embedder, 'embed'>): Promise<Tableau> {
  const P = poly.length;
  const H = hotes.length;
  const K = SIGNAUX.length;
  const notions = poly.flatMap((p) => p.notions);

  const titresHotes = versMatrice(await embedder.embed(hotes.map((h) => h.titre), 'passage'));
  const titresPoly = versMatrice(await embedder.embed(poly.map((p) => p.titre), 'notion'));
  const sujetsHotes = versMatrice(await embedder.embed(hotes.map((h) => `${h.titre}. ${h.textes.description}`), 'passage'));
  const sujetsPoly = versMatrice(await embedder.embed(poly.map((p) => `${p.titre}. ${p.notions.map((n) => n.en).join(', ')}`), 'passage'));

  // Le titre lu par le critère peut être en coréen : le titre anglais du catalogue compte alors aussi comme un passage.
  const notionsSens = Float32Array.from(r.meilleurs.valeur);
  const vecteursNotions = versMatrice(r.vecteursNotions);
  hotes.forEach((x, h) => {
    if (x.titre === x.textes.titre) return;
    for (let n = 0; n < notions.length; n++) notionsSens[n * H + h] = Math.max(notionsSens[n * H + h], produit(vecteursNotions, n, titresHotes, h));
  });

  // Le titre d'un cours compte double : ses mots disent mieux de quoi il parle.
  const index = indexer(
    hotes.map((x) => {
      const t = mots(x.titre);
      return [...t, ...t, ...mots(x.textes.description), ...mots(x.textes.plan ?? '')];
    }),
  );
  const notionsMots = new Float32Array(notions.length * H);
  notions.forEach((notion, n) => {
    const siens = [...new Set(mots(notion.en))];
    const poids = siens.map((m) => rarete(index, m));
    const total = poids.reduce((a, b) => a + b, 0) || 1;
    siens.forEach((m, i) => {
      for (const { document } of index.presences.get(m) ?? []) notionsMots[n * H + document] += poids[i] / total;
    });
  });

  // Une notion que beaucoup de cours couvrent (« programmation ») distingue moins qu'une notion rare.
  const poidsNotion = notions.map((_, n) => {
    let couverts = 0;
    for (let h = 0; h < H; h++) if (notionsSens[n * H + h] >= SEUIL_CRITERE) couverts++;
    return -Math.log((couverts + 1) / (H + 1));
  });

  const valeurs = new Float32Array(P * H * K);
  for (let p = 0; p < P; p++) {
    // Un mot présent dans plusieurs notions compte plus, mais pas autant de fois.
    const recherche = new Map<string, number>();
    for (const n of poly[p].notions) for (const m of new Set(mots(n.en))) recherche.set(m, (recherche.get(m) ?? 0) + 1);
    for (const [m, fois] of recherche) recherche.set(m, Math.sqrt(fois));
    const bm25 = noterMots(index, recherche);
    for (let h = 0; h < H; h++) {
      let sens = 0;
      let parMots = 0;
      let total = 0;
      for (let n = r.debut[p]; n < r.debut[p + 1]; n++) {
        sens += poidsNotion[n] * douceur(notionsSens[n * H + h]);
        parMots += poidsNotion[n] * notionsMots[n * H + h];
        total += poidsNotion[n];
      }
      valeurs.set([sens / (total || 1), parMots / (total || 1), produit(sujetsPoly, p, sujetsHotes, h), produit(titresPoly, p, titresHotes, h), bm25[h]], (p * H + h) * K);
    }
  }
  ajouterContexte(valeurs, P, hotes);
  return { valeurs, hotes: H, notionsSens, notionsMots };
}

/**
 * Trois signaux de contexte : un cours d'algèbre ressemble un peu à tous les cours de mathématiques de Poly, mais surtout à un
 * seul. La note de premier passage est la moyenne de trois signaux centrés et réduits, sans aucun avis de juge.
 */
function ajouterContexte(valeurs: Float32Array, P: number, hotes: readonly HoteLu[]): void {
  const H = hotes.length;
  const K = SIGNAUX.length;
  const premiere = new Float32Array(P * H);
  const bases = (['sujet', 'mots', 'titre'] as const).map((s) => SIGNAUX.indexOf(s));
  for (const j of bases) {
    let somme = 0;
    let carres = 0;
    for (let i = 0; i < P * H; i++) {
      const v = valeurs[i * K + j];
      somme += v;
      carres += v * v;
    }
    const moyenne = somme / (P * H);
    const ecart = Math.sqrt(Math.max(0, carres / (P * H) - moyenne * moyenne)) || 1;
    for (let i = 0; i < P * H; i++) premiere[i] += (valeurs[i * K + j] - moyenne) / ecart / bases.length;
  }
  const [margePoly, rangPoly, margeUniversite] = (['margePoly', 'rangPoly', 'margeUniversite'] as const).map((s) => SIGNAUX.indexOf(s));

  /** L'avance de chacun sur le meilleur des autres ; 3 (le plafond) s'il est seul. */
  const avances = (notes: readonly number[]): number[] => {
    const [un = -Infinity, deux = -Infinity] = [...notes].sort((a, b) => b - a);
    return notes.map((v) => borner(v - (v === un ? deux : un)));
  };
  for (let h = 0; h < H; h++) {
    const notes = Array.from({ length: P }, (_, p) => premiere[p * H + h]);
    const ordre = [...notes].sort((a, b) => b - a);
    avances(notes).forEach((a, p) => {
      valeurs[(p * H + h) * K + margePoly] = a;
      valeurs[(p * H + h) * K + rangPoly] = Math.log(1 + ordre.indexOf(notes[p]));
    });
  }
  const parUniversite = new Map<string, number[]>();
  hotes.forEach(({ universite }, h) => parUniversite.set(universite, [...(parUniversite.get(universite) ?? []), h]));
  for (const siens of parUniversite.values()) {
    for (let p = 0; p < P; p++) {
      avances(siens.map((h) => premiere[p * H + h])).forEach((a, i) => {
        valeurs[(p * H + siens[i]) * K + margeUniversite] = a;
      });
    }
  }
}
