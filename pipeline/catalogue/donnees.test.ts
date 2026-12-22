import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { empreinteDe } from './assembler.js';
import { type CoursCatalogue, coursCatalogue, fichierTraductions } from './modele.js';

const json = (chemin: string) => JSON.parse(readFileSync(chemin, 'utf8'));
const catalogue: CoursCatalogue[] = json('data/catalogue/kaist-kr.json');
const traductions = fichierTraductions.parse(json('data/catalogue/kaist-kr.traductions.json'));
const fautifs = (test: (c: CoursCatalogue) => boolean) => catalogue.filter(test).map((c) => c._id);
const HANGUL = /\p{Script=Hangul}/u;

describe('catalogue de KAIST enregistré', () => {
  it('respecte le format, avec un identifiant unique par cours', () => {
    for (const c of catalogue) expect(coursCatalogue.parse(c), c._id).toEqual(c);
    expect(new Set(catalogue.map((c) => c._id)).size).toBe(catalogue.length);
  });

  it('contient les deux départements et les deux cycles', () => {
    for (const d of ['informatique', 'genie-electrique']) {
      for (const n of ['premier-cycle', 'cycles-superieurs']) {
        expect(catalogue.filter((c) => c.departement === d && c.niveau === n).length, `${d} ${n}`).toBeGreaterThan(50);
      }
    }
  });

  it('a chaque cours traduit et classé, depuis le texte publié aujourd’hui', () => {
    expect(fautifs((c) => !c.traitement || !c.titre.fr || !c.titre.en || c.categories === null)).toEqual([]);
    expect(fautifs((c) => c.description !== null && (!c.description.fr || !c.description.en))).toEqual([]);
    expect(
      fautifs((c) => traductions.cours[c._id]?.empreinte !== empreinteDe({ titre: c.titre.original, description: c.description?.original ?? null })),
    ).toEqual([]);
  });

  it('n’a ni coréen dans une traduction, ni traduction coupée', () => {
    expect(fautifs((c) => [c.titre.fr, c.titre.en, c.description?.fr, c.description?.en].some((t) => t && HANGUL.test(t)))).toEqual([]);
    // Le français est normalement plus long que l'anglais : nettement plus court, c'est un résumé ou une coupure.
    expect(fautifs((c) => c.description !== null && c.description.fr!.length < 0.85 * c.description.en!.length)).toEqual([]);
  });

  it('ne laisse sans catégorie que les cours dont le sujet n’est pas publié', () => {
    expect(fautifs((c) => c.categories?.length === 0 && c.description !== null && !/special topics|특강/i.test(c.titre.original))).toEqual([]);
  });
});
