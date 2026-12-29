import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FICHIERS, type FichierCoursHotes } from '../../../shared/mvp/index.js';
import { lireCatalogue, titresTraduits } from '../../catalogue/titres.js';
import { lireOffre } from '../../offre/modele.js';
import { CYCLES_SUP_FERMES, DOSSIER_COLLECTE_HOTES, DOSSIER_COPIES_HOTES, DOSSIER_SORTIE, LISTES_DE_SESSION, UNIVERSITES_COREE, UNIVERSITES_LUES_EUROPE, UNIVERSITES_REPRISES_EUROPE, UNIVERSITES_RETENUES, TRADUCTIONS, TRADUCTIONS_HORS_GIT } from '../config.js';
import { ajouterCatalogue } from './ajoutCatalogue.js';
import {
  codeAffiche,
  comparaison,
  descriptionGenerale,
  lireCollecte,
  niveauPublie,
  relireCopiesBrutes,
  sansCyclesSupAsie,
  versCoursHote,
  versFichierCoursHotes,
} from './coursHotes.js';
import { ajouterTraductions, lireTraductions } from './traductions.js';

const collectes = UNIVERSITES_RETENUES.map((u) => lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)));
const europe = collectes.filter((c) => ([...UNIVERSITES_REPRISES_EUROPE, ...UNIVERSITES_LUES_EUROPE] as readonly string[]).includes(c.universite));
const asie = collectes.filter((c) => !europe.includes(c));
const coree = collectes.filter((c) => (UNIVERSITES_COREE as readonly string[]).includes(c.universite));
const de = (u: string) => collectes.find((c) => c.universite === u)!;
const ferme = (u: string): boolean => u in CYCLES_SUP_FERMES;
const copies = existsSync(join(DOSSIER_COPIES_HOTES, 'index.json'));

describe('cours des universités (data/mvp/cours-hotes)', () => {
  it('reprend toutes les listes publiées', () => {
    expect(asie.map((c) => [c.universite, c.cours.length])).toEqual([
      ['kaist-kr', 377],
      ['korea-kr', 181],
      ['postech-kr', 190],
      ['snu-kr', 94],
      ['cityu-hk', 14],
      ['doshisha-jp', 23],
      ['nagoya-jp', 36],
      ['ncku-tw', 16],
      ['ntu-tw', 96],
      ['ntust-tw', 145],
      ['nycu-tw', 134],
      ['sciencetokyo-jp', 53],
      ['sjtu-cn', 124],
      ['tohoku-jp', 5],
      ['tongji-cn', 65],
      ['nanyang-technological-university-sg', 227],
      ['singapore-university-of-technology-and-design-sg', 66],
      ['indian-institute-of-technology-delhi-iit-delhi-in', 332],
      ['indian-institute-of-technology-guwahati-iit-guwahati-in', 111],
      ['indian-institute-of-technology-bombay-iit-bombay-in', 166],
      ['universiti-malaya-um-my', 103],
      ['universiti-teknologi-malaysia-utm-my', 120],
      ['chulalongkorn-university-th', 69],
      ['vinuniversity-vn', 48],
    ]);
  });

  it('garde le niveau publié et la source de chaque cours', () => {
    expect(niveauPublie('undergrad')).toBe('premier-cycle');
    expect(niveauPublie('grad')).toBe('cycles-superieurs');
    expect(niveauPublie(undefined)).toBeNull();
    for (const c of coree) for (const x of c.cours) expect(x.niveau, `${c.universite} ${x.code}`).not.toBeNull();
    for (const x of de('snu-kr').cours) expect(x.source.consulteLe).toBe('2026-11-12');
    expect(de('kaist-kr').cours.find((x) => x.code === 'CS.10001')?.source.url).toBe('https://cs.kaist.ac.kr/education/undergraduate');
  });

  it('rattache chaque description à la copie brute lue (adresse, date, sha256)', () => {
    for (const c of collectes) {
      // Une liste reprise du premier site n'a pas toujours gardé son empreinte : l'adresse et la date y sont.
      for (const x of c.cours) {
        if (!x.description) continue;
        expect(x.description.source.url, `${c.universite} ${x.code}`).toMatch(/^https?:\/\//);
        expect(x.description.source.consulteLe, `${c.universite} ${x.code}`).toMatch(/^2026-\d{2}-\d{2}/);
      }
    }
    for (const c of coree) {
      for (const x of c.cours) {
        if (!x.description) continue;
        expect(x.description.source.sha256, `${c.universite} ${x.code}`).toMatch(/^[0-9a-f]{64}$/);
      }
    }
    const postech = de('postech-kr').cours.filter((x) => x.description);
    for (const x of postech) expect(x.description!.source.url).toMatch(/^https:\/\/plms\.postech\.ac\.kr\/local\/ubion\/course\/syllabusV\.php\?id=\d+$/);
  });

  it('exporte le lien de la description, jamais son texte', () => {
    const kaist = de('kaist-kr').cours.find((x) => x.code === 'CS.10001')!;
    const exporte = versCoursHote(kaist, true);
    expect(exporte).toMatchObject({
      id: 'CS.10001',
      code: 'CS.10001',
      lienDescription: 'https://cs.kaist.ac.kr/education/undergraduate',
      niveau: 'premier-cycle',
      comparaison: 'comparee',
      descriptionGenerale: false,
    });
    expect(JSON.stringify(exporte)).not.toContain(kaist.description!.texte!.slice(0, 30));
    for (const c of coree) expect(JSON.stringify(c), c.universite).not.toMatch(/Levy|교수님/);
    const sans = de('korea-kr').cours.find((x) => !x.description && x.niveau === 'premier-cycle')!;
    expect(versCoursHote(sans, true)).toMatchObject({ lienDescription: null, comparaison: 'description-absente' });
  });

  it('ne versionne ni le texte ni le plan des fiches POSTECH et des descriptions nominatives', () => {
    const kaist = de('kaist-kr').cours.find((x) => x.code === 'EE.49904(071)')!;
    expect(Object.keys(kaist.description!).sort()).toEqual(['langue', 'source']);
    for (const x of de('postech-kr').cours) {
      expect(x.description, x.code).not.toBeNull();
      expect(Object.keys(x.description!).sort(), x.code).toEqual(['langue', 'source']);
    }
  });

  it.skipIf(!copies)('relit le texte des fiches POSTECH dans les copies brutes de data/raw', async () => {
    const relue = await relireCopiesBrutes(de('postech-kr'), DOSSIER_COPIES_HOTES);
    expect(relue.cours.filter((x) => (x.description?.texte?.length ?? 0) >= 20)).toHaveLength(190);
    expect(relue.cours.filter((x) => x.description?.plan)).toHaveLength(173);
    const kaist = await relireCopiesBrutes(de('kaist-kr'), DOSSIER_COPIES_HOTES);
    const nominative = kaist.cours.find((x) => x.code === 'EE.49904(071)')!;
    expect(nominative.description?.texte?.length).toBeGreaterThan(20);
    expect(kaist.cours.filter((x) => x.description?.texte === undefined && x.description)).toEqual([]);
  });

  it('un texte gardé hors de git passe avant la copie brute, même pour une fiche POSTECH', async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'hors-git-'));
    try {
      const texte = 'Fundamentals of marketing for engineers.';
      writeFileSync(join(dossier, 'textes-hors-git.json'), JSON.stringify({ 'postech-kr EXM100': { texte, plan: null } }));
      const source = { url: 'https://plms.postech.ac.kr/local/ubion/course/syllabusV.php?id=1', consulteLe: '2026-12-25', sha256: 'a'.repeat(64) };
      const cours = { code: 'EXM100', titre: 'Exemple', credits: 3, heures: null, niveau: 'premier-cycle' as const, source, description: { langue: 'en' as const, source } };
      const relue = await relireCopiesBrutes({ universite: 'postech-kr', cours: [cours] }, dossier);
      expect(relue.cours[0].description).toMatchObject({ texte, plan: null });
      await expect(relireCopiesBrutes({ universite: 'postech-kr', cours: [{ ...cours, code: 'EXM200' }] }, dossier)).rejects.toThrow(/copie brute/);
    } finally {
      rmSync(dossier, { recursive: true });
    }
  });

  it('dit pourquoi un cours n’est pas comparé : cycles supérieurs fermés, description absente ou dans une autre langue', () => {
    const raisons = asie.map((c) => {
      const n: Record<string, number> = {};
      for (const x of c.cours) n[comparaison(x, ferme(c.universite))] = (n[comparaison(x, ferme(c.universite))] ?? 0) + 1;
      return [c.universite, n];
    });
    expect(raisons).toEqual([
      ['kaist-kr', { comparee: 152, 'cycles-superieurs-fermes': 220, 'description-absente': 4, 'description-coreen-seulement': 1 }],
      ['korea-kr', { comparee: 55, 'cycles-superieurs-fermes': 88, 'description-absente': 38 }],
      ['postech-kr', { comparee: 149, 'description-coreen-seulement': 41 }],
      ['snu-kr', { comparee: 71, 'description-absente': 22, 'description-coreen-seulement': 1 }],
      ['cityu-hk', { comparee: 6, 'description-absente': 8 }],
      ['doshisha-jp', { comparee: 23 }],
      ['nagoya-jp', { comparee: 36 }],
      ['ncku-tw', { comparee: 16 }],
      ['ntu-tw', { comparee: 79, 'description-absente': 14, 'description-chinois-seulement': 3 }],
      ['ntust-tw', { comparee: 129, 'description-chinois-seulement': 16 }],
      ['nycu-tw', { comparee: 113, 'description-absente': 14, 'description-chinois-seulement': 7 }],
      ['sciencetokyo-jp', { comparee: 45, 'description-absente': 8 }],
      ['sjtu-cn', { comparee: 120, 'description-absente': 4 }],
      ['tohoku-jp', { comparee: 5 }],
      ['tongji-cn', { 'description-absente': 65 }],
      ['nanyang-technological-university-sg', { comparee: 227 }],
      ['singapore-university-of-technology-and-design-sg', { comparee: 66 }],
      ['indian-institute-of-technology-delhi-iit-delhi-in', { comparee: 312, 'cycles-superieurs-fermes': 20 }],
      ['indian-institute-of-technology-guwahati-iit-guwahati-in', { comparee: 106, 'description-absente': 5 }],
      ['indian-institute-of-technology-bombay-iit-bombay-in', { comparee: 149, 'description-absente': 17 }],
      ['universiti-malaya-um-my', { comparee: 103 }],
      ['universiti-teknologi-malaysia-utm-my', { comparee: 120 }],
      ['chulalongkorn-university-th', { comparee: 69 }],
      ['vinuniversity-vn', { comparee: 48 }],
    ]);
  });

  it('Europe : cours lus et comparés de chaque université, donnés en anglais ou en français, sans courriel ni balise', () => {
    expect(europe.map((c) => [c.universite, c.cours.length, c.cours.filter((x) => comparaison(x, false) === 'comparee').length])).toMatchInlineSnapshot(`
      [
        [
          "aalto-university-fi",
          122,
          121,
        ],
        [
          "chalmers-tekniska-hogskola-se",
          119,
          119,
        ],
        [
          "ecole-polytechnique-federale-epf-lausanne-ch",
          166,
          166,
        ],
        [
          "kungliga-tekniska-hogskolan-kth-se",
          311,
          311,
        ],
        [
          "lunds-universitet-se",
          108,
          108,
        ],
        [
          "uppsala-universitet-se",
          79,
          78,
        ],
        [
          "centrale-mediterranee-ex-ecole-centrale-marseille-fr",
          53,
          32,
        ],
        [
          "centralesupelec-fr",
          42,
          41,
        ],
        [
          "ceske-vysoke-uceni-technicke-v-praze-cz",
          183,
          171,
        ],
        [
          "ecole-centrale-nantes-fr",
          104,
          104,
        ],
        [
          "ecole-nationale-superieure-de-techniques-avancees-fr",
          68,
          1,
        ],
        [
          "ecole-polytechnique-fr",
          145,
          40,
        ],
        [
          "eurecom-fr",
          68,
          68,
        ],
        [
          "ghent-university-be",
          69,
          69,
        ],
        [
          "grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr",
          14,
          12,
        ],
        [
          "grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr",
          129,
          116,
        ],
        [
          "grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr",
          88,
          87,
        ],
        [
          "grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr",
          107,
          53,
        ],
        [
          "grenoble-inp-polytech-grenoble-fr",
          66,
          59,
        ],
        [
          "imt-mines-albi-fr",
          37,
          1,
        ],
        [
          "imt-mines-ales-fr",
          54,
          0,
        ],
        [
          "inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr",
          50,
          47,
        ],
        [
          "institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr",
          91,
          6,
        ],
        [
          "johannes-kepler-universitat-linz-at",
          170,
          168,
        ],
        [
          "karlsruher-institut-fur-technologie-de",
          86,
          86,
        ],
        [
          "katholieke-universiteit-leuven-ku-leuven-be",
          52,
          52,
        ],
        [
          "lulea-tekniska-universitet-se",
          53,
          53,
        ],
        [
          "lut-university-fi",
          156,
          156,
        ],
        [
          "mines-saint-etienne-fr",
          129,
          116,
        ],
        [
          "norges-teknisk-naturvitenskapelige-universitet-no",
          140,
          140,
        ],
        [
          "politecnico-di-torino-it",
          147,
          147,
        ],
        [
          "technische-universitat-clausthal-de",
          22,
          15,
        ],
        [
          "technische-universitat-darmstadt-de",
          42,
          42,
        ],
        [
          "technische-universitat-dresden-de",
          25,
          25,
        ],
        [
          "technische-universitat-munchen-tum-de",
          193,
          183,
        ],
        [
          "technische-universiteit-eindhoven-nl",
          82,
          80,
        ],
        [
          "tecnico-lisboa-ist-pt",
          164,
          1,
        ],
        [
          "telecom-paris-fr",
          157,
          30,
        ],
        [
          "telecom-sudparis-fr",
          80,
          0,
        ],
        [
          "trinity-college-dublin-ie",
          61,
          61,
        ],
        [
          "universidad-de-malaga-es",
          26,
          25,
        ],
        [
          "universidad-de-sevilla-es",
          20,
          20,
        ],
        [
          "universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es",
          63,
          56,
        ],
        [
          "universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es",
          29,
          8,
        ],
        [
          "universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es",
          20,
          20,
        ],
        [
          "universidad-pontificia-comillas-madrid-icai-school-of-engineering-es",
          42,
          15,
        ],
        [
          "universita-di-bologna-it",
          109,
          109,
        ],
        [
          "universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es",
          18,
          0,
        ],
        [
          "universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es",
          61,
          0,
        ],
        [
          "universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es",
          37,
          0,
        ],
        [
          "universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es",
          108,
          101,
        ],
        [
          "universitat-politecnica-de-valencia-es",
          68,
          0,
        ],
        [
          "universite-catholique-de-louvain-be",
          136,
          128,
        ],
        [
          "universite-de-liege-be",
          86,
          85,
        ],
        [
          "universite-de-technologie-de-compiegne-fr",
          83,
          0,
        ],
        [
          "universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be",
          144,
          76,
        ],
        [
          "vilnius-gediminas-technical-university-lt",
          211,
          209,
        ],
        [
          "wroclaw-university-of-science-and-technology-pl",
          77,
          77,
        ],
      ]
    `);
    for (const c of europe) {
      expect(new Set(c.cours.map((x) => x.code)).size, c.universite).toBe(c.cours.length);
      expect(JSON.stringify(c).match(/.{20}([\w.]+@[\w-]+\.\w+|<\/?(p|br|div|li|span)\b|&(amp|lt|gt|nbsp);)/g), c.universite).toBeNull();
      for (const x of c.cours) expect(x.langues?.length ?? 1, `${c.universite} ${x.code}`).toBeGreaterThan(0);
    }
  });

  it('signale les cours à sujet variable dont la description est celle du cours-cadre', () => {
    const generales = (u: string) => de(u).cours.filter(descriptionGenerale).map((x) => x.code);
    expect(generales('snu-kr')).toContain('M1522.004700');
    expect(generales('snu-kr')).toHaveLength(16);
    expect(generales('kaist-kr')).toHaveLength(37);
    expect(generales('korea-kr')).toEqual(['MATH469', 'MATH487']);
    // Fiche de la section (POSTECH) ou description du sujet « 〈…〉 » (KAIST) : propre à la session.
    expect(generales('postech-kr')).toEqual([]);
    expect(generales('kaist-kr').filter((c) => c.startsWith('EE.49904'))).toEqual([]);
    expect(generales('kaist-kr')).toContain('EE.49901');
  });

  it('web/public/data/cours-hotes est la traduction exacte de la collecte et des catalogues', async () => {
    const traductions = { ...lireTraductions(TRADUCTIONS), ...lireTraductions(TRADUCTIONS_HORS_GIT) };
    for (const collecte of collectes) {
      // Sans les copies brutes, les cours dont le texte est hors de git ne peuvent pas être refaits : on les laisse de côté.
      const horsGit = new Set(copies ? [] : collecte.cours.filter((x) => x.description && x.description.texte === undefined).map((x) => x.code));
      const c = copies ? await relireCopiesBrutes(collecte, DOSSIER_COPIES_HOTES) : collecte;
      const ecrit = JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.coursHotes(c.universite)), 'utf8')) as FichierCoursHotes;
      const catalogue = lireCatalogue(c.universite);
      const complete = ajouterTraductions(sansCyclesSupAsie(ajouterCatalogue(c, catalogue, LISTES_DE_SESSION.has(c.universite))), traductions);
      const refait = versFichierCoursHotes(complete, ferme(c.universite), titresTraduits(catalogue, lireOffre(c.universite)));
      const garder = (f: FichierCoursHotes): FichierCoursHotes => ({ ...f, cours: f.cours.filter((x) => !horsGit.has(x.id)) });
      expect(garder(ecrit)).toEqual(garder(lireOffre(c.universite) ? { ...refait, coursLibres: true } : refait));
    }
    // Avec les copies brutes, relire les 82 universités prend de 4 à 6 s.
  }, 20_000);

  it('ne publie aucun cours de cycles supérieurs d’Asie ; en Europe, la maîtrise reste', () => {
    const cours = (cs: typeof collectes) =>
      cs.flatMap((c) => (JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.coursHotes(c.universite)), 'utf8')) as FichierCoursHotes).cours);
    expect(cours(asie).filter((x) => x.niveau === 'cycles-superieurs')).toEqual([]);
    expect(cours(europe).some((x) => x.niveau === 'cycles-superieurs')).toBe(true);
  });

  it('écrit « Sans code » pour un cours publié sans code', () => {
    expect(['apprentissage-machine', 'algebre', 'CS.30000', 'INFRES_9_5_DL', '103000489', 'S 1639', 'v2a'].map(codeAffiche)).toEqual([
      'Sans code',
      'Sans code',
      'CS.30000',
      'INFRES_9_5_DL',
      '103000489',
      'S 1639',
      'v2a',
    ]);
  });

  it('affiche les titres coréens de KAIST en français, avec le titre publié à côté', () => {
    const titres = titresTraduits(lireCatalogue('kaist-kr'), lireOffre('kaist-kr'));
    const { cours } = versFichierCoursHotes(de('kaist-kr'), true, titres);
    expect(cours.filter((c) => /\p{Script=Hangul}/u.test(c.titre))).toEqual([]);
    const algo = de('kaist-kr').cours.find((c) => c.code === 'CS.30000')!;
    expect(versCoursHote(algo, true, titres)).toMatchObject({ titre: 'Introduction aux algorithmes', titreOriginal: '알고리즘 개론' });
    // Titre changé chez KAIST depuis la traduction : le titre publié reste.
    expect(versCoursHote({ ...algo, titre: '새 제목' }, true, titres)).toMatchObject({ titre: '새 제목' });
    // Un titre publié en anglais est le titre officiel : il ne change pas.
    const infonuagique = cours.find((c) => c.code === 'EE.30024')!;
    expect(infonuagique.titre).toBe('Introduction to Cloud Computing');
    expect(infonuagique).not.toHaveProperty('titreOriginal');
  });

  it('garde le titre anglais que l’université publie, jamais notre propre traduction anglaise', () => {
    const kaist = titresTraduits(lireCatalogue('kaist-kr'), lireOffre('kaist-kr'));
    const ecrit = versFichierCoursHotes(de('kaist-kr'), true, kaist).cours.find((c) => c.code === 'CS.30800')!;
    expect(ecrit).toMatchObject({ titreOriginal: '컴퓨터 그래픽스 개론', titreAnglais: 'Introduction to Computer Graphics' });
    // Sans la liste officielle, le catalogue de KAIST n'a que notre traduction : elle ne passe pas pour un titre publié.
    expect(titresTraduits(lireCatalogue('kaist-kr')).get('CS.30800')).not.toHaveProperty('en');
    const snu = lireCatalogue('snu-kr');
    const publies = snu.filter((c) => c.titre.langueOriginale !== 'en' && c.titre.enPublie);
    expect(publies.length).toBeGreaterThan(0);
    for (const c of publies) expect(titresTraduits(snu).get(c.code)?.en).toBe(c.titre.en);
  });
});
