import { describe, expect, it } from 'vitest';
import { cosine, scoreNotions, seuilsParNotion } from '../criterion/content.js';
import type { Embedder } from '../criterion/embedder.js';
import { splitPassages } from '../criterion/passages.js';
import { hasard } from './banc.js';
import { comparerNotions } from './ressemblances.js';
import { meilleursPassages, produit, versMatrice } from './vecteurs.js';

/** Des vecteurs quelconques, mais toujours les mêmes. */
const vecteurs = (n: number, taille: number, graine: number): number[][] => {
  const h = hasard(graine);
  return Array.from({ length: n }, () => Array.from({ length: taille }, () => h() - 0.5));
};

describe('cosinus rapide', () => {
  it('donne la même chose que `cosine`, quelle que soit la taille des vecteurs', () => {
    for (const taille of [1, 3, 4, 7, 384]) {
      const [a, b] = [vecteurs(3, taille, 1), vecteurs(4, taille, 2)];
      const [ma, mb] = [versMatrice(a), versMatrice(b)];
      a.forEach((x, i) => b.forEach((y, j) => expect(produit(ma, i, mb, j)).toBeCloseTo(cosine(x, y), 5)));
    }
  });

  it('un vecteur nul a un cosinus de 0, pas NaN', () => {
    expect(produit(versMatrice([[0, 0]]), 0, versMatrice([[1, 0]]), 0)).toBe(0);
  });

  it('garde le meilleur passage de chaque cours, le premier à égalité, et -1 sans passage', async () => {
    const m = await meilleursPassages(versMatrice([[1, 0]]), versMatrice([[0, 1], [1, 0], [1, 1]]), [[0, 2], [2, 1, 1], []]);
    expect([...m.passage]).toEqual([1, 1, -1]);
    expect(m.valeur[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(m.valeur[2]).toBe(0);
  });

  it('le produit d’ONNX Runtime, pris au-delà d’un million de cosinus, donne les mêmes passages que la boucle', async () => {
    const [notions, textes] = [versMatrice(vecteurs(40, 8, 3)), versMatrice(vecteurs(26_000, 8, 4))];
    // 26 000 passages : deux lots, dont un cours à cheval sur les deux.
    const passages = [Array.from({ length: 300 }, (_, i) => 23_850 + i), [0, 25_999], [5]];
    const m = await meilleursPassages(notions, textes, passages);
    for (let n = 0; n < notions.n; n++) {
      passages.forEach((l, h) => {
        const notes = l.map((t) => produit(notions, n, textes, t));
        expect(m.valeur[n * 3 + h]).toBeCloseTo(Math.max(...notes), 5);
        expect(notes[m.passage[n * 3 + h]]).toBeCloseTo(Math.max(...notes), 5);
      });
    }
  });
});

describe('notions atteintes', () => {
  // Un vecteur quelconque par texte, tiré de ses lettres.
  const embedder: Pick<Embedder, 'embed'> = {
    embed: async (textes) => textes.map((t) => vecteurs(1, 6, [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1_000_003, 7))[0]),
  };
  const poly = Array.from({ length: 6 }, (_, p) => ({ notions: Array.from({ length: 5 }, (_, i) => ({ id: `n${i}`, fr: `notion ${p}.${i}`, en: `notion ${p}.${i}` })) }));
  const cours = Array.from({ length: 30 }, (_, h) => ({ titre: `Cours ${h}`, description: `Sujet ${h}. Autre sujet ${h % 7}. Commun.`, plan: h % 3 ? null : `Semaine ${h}; Fin` }));

  it('répond exactement comme le critère gelé, notion par notion', async () => {
    const r = await comparerNotions(poly, cours, embedder);
    let trouvees = 0;
    for (const seuil of [0.3, 0.55, 0.7]) {
      const presque = { similarity: 0.7, threshold: 0.7 };
      for (const [p, { notions }] of poly.entries()) {
        const vecs = r.vecteursNotions.slice(r.debut[p], r.debut[p + 1]);
        const seuils = seuilsParNotion(vecs, seuil, presque);
        for (const [h, c] of cours.entries()) {
          const attendu = scoreNotions(notions, vecs, await embedder.embed(splitPassages({ title: c.titre, description: c.description, outline: c.plan }), 'passage'), seuil, presque);
          const ici = notions.filter((_, i) => r.atteint(r.debut[p] + i, h, seuils[i])).map((n) => n.id);
          expect(ici).toEqual(attendu.found);
          trouvees += ici.length;
        }
      }
    }
    expect(trouvees).toBeGreaterThan(100);
  });
});
