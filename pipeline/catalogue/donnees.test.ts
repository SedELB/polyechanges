import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { empreinteDe } from './assembler.js';
import { HANGUL } from './commun.js';
import { type CoursCatalogue, coursCatalogue, fichierTraductions } from './modele.js';

const DOSSIER = 'data/catalogue';
const json = (chemin: string) => JSON.parse(readFileSync(chemin, 'utf8'));

/** Nombre minimal de cours par département et par cycle : une page changée ou coupée ferait chuter ces nombres. */
const ATTENDUS: Readonly<Record<string, readonly [string, string, number][]>> = {
  'kaist-kr': [
    ['informatique', 'premier-cycle', 60],
    ['informatique', 'cycles-superieurs', 80],
    ['genie-electrique', 'premier-cycle', 70],
    ['genie-electrique', 'cycles-superieurs', 130],
  ],
  'korea-kr': [
    ['informatique', 'premier-cycle', 70],
    ['informatique', 'cycles-superieurs', 130],
    ['genie-electrique', 'premier-cycle', 75],
    // Le département de génie électrique ne publie pas sa liste des cycles supérieurs : listes d'échange seulement.
    ['genie-electrique', 'cycles-superieurs', 25],
  ],
  'postech-kr': [
    ['informatique', 'premier-cycle', 50],
    ['informatique', 'cycles-superieurs', 60],
    ['genie-electrique', 'premier-cycle', 60],
    ['genie-electrique', 'cycles-superieurs', 75],
  ],
  'snu-kr': [
    ['informatique', 'premier-cycle', 45],
    ['informatique', 'cycles-superieurs', 55],
    ['genie-electrique', 'premier-cycle', 45],
    ['genie-electrique', 'cycles-superieurs', 70],
  ],
};

/** Génie biomédical, et deux survols sans sujet précis : aucune des 16 catégories ne convient. */
const HORS_DES_16 = new Set(['postech-kr:EECE480', 'postech-kr:EECE591', 'snu-kr:4190.423', 'snu-kr:430.502']);

it('chaque catalogue enregistré est vérifié ici', () => {
  const fichiers = readdirSync(DOSSIER).filter((f) => /^[a-z-]+\.json$/.test(f));
  expect(fichiers.map((f) => f.replace('.json', '')).sort()).toEqual(Object.keys(ATTENDUS).sort());
});

describe.each(Object.keys(ATTENDUS))('catalogue de %s', (universite) => {
  const catalogue: CoursCatalogue[] = json(`${DOSSIER}/${universite}.json`);
  const traductions = fichierTraductions.parse(json(`${DOSSIER}/${universite}.traductions.json`));
  const fautifs = (test: (c: CoursCatalogue) => boolean) => catalogue.filter(test).map((c) => c._id);

  it('respecte le format, avec un identifiant unique par cours', () => {
    for (const c of catalogue) expect(coursCatalogue.parse(c), c._id).toEqual(c);
    expect(new Set(catalogue.map((c) => c._id)).size).toBe(catalogue.length);
    expect(fautifs((c) => c.universite !== universite)).toEqual([]);
  });

  it('contient les deux départements et les deux cycles', () => {
    for (const [d, n, minimum] of ATTENDUS[universite]!) {
      expect(catalogue.filter((c) => c.departement === d && c.niveau === n).length, `${d} ${n}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it('a chaque cours traduit et classé, depuis le texte publié aujourd’hui', () => {
    expect(fautifs((c) => !c.traitement || !c.titre.fr || !c.titre.en || c.categories === null)).toEqual([]);
    expect(fautifs((c) => c.description !== null && (!c.description.fr || !c.description.en))).toEqual([]);
    const empreinte = ({ titre, description }: CoursCatalogue) =>
      empreinteDe({
        titre: titre.original,
        description: description?.original ?? null,
        titreAnglais: titre.langueOriginale === 'ko' && titre.enPublie ? titre.en : null,
      });
    expect(fautifs((c) => traductions.cours[c._id]?.empreinte !== empreinte(c))).toEqual([]);
  });

  it('n’a ni coréen dans une traduction, ni traduction coupée', () => {
    expect(fautifs((c) => [c.titre.fr, c.titre.en, c.description?.fr, c.description?.en].some((t) => t && HANGUL.test(t)))).toEqual([]);
    // Le français est normalement plus long que l'anglais : nettement plus court, c'est un résumé ou une coupure.
    expect(fautifs((c) => c.description !== null && c.description.fr!.length < 0.85 * c.description.en!.length)).toEqual([]);
  });

  it('ne laisse sans catégorie que les cours dont le sujet n’est pas publié, ou n’est dans aucune des 16', () => {
    const general = (c: CoursCatalogue) => c.description === null || /\btopics\b|특강/i.test(`${c.titre.original} ${c.titre.en}`);
    expect(fautifs((c) => c.categories?.length === 0 && !general(c) && !HORS_DES_16.has(c._id))).toEqual([]);
  });

  it('contient tous les cours que le site affiche, sauf ceux de maths hors catalogue', () => {
    const connus = new Set(catalogue.flatMap((c) => [c.code, ...c.autresCodes]));
    const site: { cours: { code: string }[] } = json(`data/mvp/cours-hotes/${universite}.json`);
    expect(site.cours.map((c) => c.code).filter((code) => !connus.has(code) && !/^(MATH|MTH)/.test(code))).toEqual([]);
  });

  it('ne garde pas le texte des fiches d’enseignants de POSTECH', () => {
    expect(fautifs((c) => (c.sourceDescription ?? c.source).url.includes('syllabusV') && c.description !== null)).toEqual([]);
  });
});
