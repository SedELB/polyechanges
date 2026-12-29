import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIVERSITES_ASIE } from './asie.js';
import { empreinteDe } from './assembler.js';
import { HANGUL } from './commun.js';
import { horsCatalogue } from './horsCatalogue.js';
import { type CoursCatalogue, coursCatalogue, fichierTraductions } from './modele.js';

const DOSSIER = 'data/catalogue';
const SINOGRAMMES = /\p{Script=Han}/u;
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

/** Cours relus un par un : aucune des 16 catégories ne convient. */
const HORS_DES_16 = new Set(
  Object.entries({
    // Biologie et génie biomédical.
    'postech-kr': 'EECE480 EECE591',
    'indian-institute-of-technology-delhi-iit-delhi-in': 'ELL7123',
    'nycu-tw': 'EEBM30021 EEBM30022 EEBM30026 EEBM30034 EECN30256 EEEC10040 EEAC30001', // EEAC30001 : création d'entreprise.
    // Biologie (CB1131), gestion (EE5081), langue et logique (SC1301).
    'nanyang-technological-university-sg': 'CB1131 EE5081 SC1301',
    // Bio-informatique, et un survol des technologies de l'information (SECP1513).
    'universiti-teknologi-malaysia-utm-my': 'SEBB4173 SEBB4193 SEBB4203 SECB3023 SECB3103 SECP1513',
    // Mécanique et fabrication.
    'ntust-tw': 'EC163A ET163A AC5004',
    'singapore-university-of-technology-and-design-sg': '10.002 10.015',
    // Gestion, et deux survols (2140111, 2143101).
    'chulalongkorn-university-th': '2140111 2143101 2143423 2182470 2190415',
    // Survols sans sujet précis, et un cours de communication (WIX2001).
    'snu-kr': '4190.423 430.502',
    'doshisha-jp': '31692001 99200025',
    'sjtu-cn': 'ECE4530J',
    'universiti-malaya-um-my': 'WIE2001 WIX2001',
  }).flatMap(([universite, codes]) => codes.split(' ').map((code) => `${universite}:${code}`)),
);

/** L'Asie hors Corée reprend des cours déjà lus : `asie.test.ts` vérifie qu'il n'en manque aucun. */
const UNIVERSITES = [...Object.keys(ATTENDUS), ...UNIVERSITES_ASIE];

it('chaque catalogue enregistré est vérifié ici', () => {
  const fichiers = readdirSync(DOSSIER).filter((f) => /^[a-z-]+\.json$/.test(f));
  expect(fichiers.map((f) => f.replace('.json', '')).sort()).toEqual([...UNIVERSITES].sort());
});

describe.each(UNIVERSITES)('catalogue de %s', (universite) => {
  const catalogue: CoursCatalogue[] = json(`${DOSSIER}/${universite}.json`);
  const traductions = fichierTraductions.parse(json(`${DOSSIER}/${universite}.traductions.json`));
  const fautifs = (test: (c: CoursCatalogue) => boolean) => catalogue.filter(test).map((c) => c._id);

  it('respecte le format, avec un identifiant unique par cours', () => {
    for (const c of catalogue) expect(coursCatalogue.parse(c), c._id).toEqual(c);
    expect(new Set(catalogue.map((c) => c._id)).size).toBe(catalogue.length);
    expect(fautifs((c) => c.universite !== universite)).toEqual([]);
  });

  it.runIf(universite in ATTENDUS)('contient les deux départements et les deux cycles', () => {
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

  it('n’a ni coréen ni chinois dans une traduction, ni traduction coupée', () => {
    expect(fautifs((c) => [c.titre.fr, c.titre.en, c.description?.fr, c.description?.en].some((t) => t && (HANGUL.test(t) || SINOGRAMMES.test(t))))).toEqual([]);
    // Le français est normalement plus long que l'anglais : nettement plus court, c'est un résumé ou une coupure.
    expect(fautifs((c) => c.description !== null && c.description.fr!.length < 0.85 * c.description.en!.length)).toEqual([]);
  });

  it('ne laisse sans catégorie que les cours dont le sujet n’est pas publié, ou n’est dans aucune des 16', () => {
    const general = (c: CoursCatalogue) => c.description === null || /\btopics\b|특강/i.test(`${c.titre.original} ${c.titre.en}`);
    expect(fautifs((c) => c.categories?.length === 0 && !general(c) && !HORS_DES_16.has(c._id))).toEqual([]);
    const listes = [...HORS_DES_16].filter((id) => id.startsWith(`${universite}:`)).sort();
    expect(fautifs((c) => HORS_DES_16.has(c._id) && c.categories?.length === 0).sort(), 'liste à jour').toEqual(listes);
  });

  it('contient tous les cours que le site affiche, sauf ceux de maths et ceux des catalogues complets', () => {
    const connus = new Set(catalogue.flatMap((c) => [c.code, ...c.autresCodes]));
    const site: { cours: { code: string }[] } = json(`data/mvp/cours-hotes/${universite}.json`);
    expect(site.cours.map((c) => c.code).filter((code) => !connus.has(code) && !/^(MATH|MTH)/.test(code)).sort()).toEqual([...horsCatalogue(universite)].sort());
  });

  it('ne garde pas le texte des fiches d’enseignants de POSTECH', () => {
    expect(fautifs((c) => (c.sourceDescription ?? c.source).url.includes('syllabusV') && c.description !== null)).toEqual([]);
  });
});
