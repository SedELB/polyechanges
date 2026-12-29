import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type CoursPolyResume, FICHIERS, type FichierCoursHotes, type FichierCoursLibres } from '../../shared/mvp/index.js';
import { DOSSIER_SORTIE } from '../mvp/config.js';
import { demandeAnglais, demandeListe, lireOffreKaist, lireReponse, ouvertEchangeKaist, titreKaist } from './kaist.js';
import { type CoursOffre, DOSSIER_OFFRE, lireOffre, lireSemblables, texteOffre, universitesOffre } from './modele.js';
import { ouvertEnEchange, versCoursLibres } from './publier.js';
import { RAPPORT, rapportAJour } from './rapport.js';
import { estLecteur } from './lecteur.js';
import { UNIVERSITES } from './universites/index.js';

const publie = <T>(chemin: string): T => JSON.parse(readFileSync(join(DOSSIER_SORTIE, chemin), 'utf8')) as T;

/** Une section, comme dans la réponse de KAIST ; le professeur y est, et ne doit pas en sortir. */
const section = (code: string, titre: string, autres: Record<string, unknown> = {}): Record<string, unknown> => ({
  subjtCd: code,
  subjtSbtlCd: null,
  subjtNm: titre,
  corseDvclsNo: 'A',
  deprtNm: 'Physics',
  subjtCrseDivNm: 'Bachelor',
  subjcDivNm: 'Major Elective',
  mtltyRcognSubjcYn: '0',
  englSubjtYn: '0',
  cdt: 3,
  lctreHrs: 3,
  experHrs: 0,
  chrgInstrNmLisup: 'Professeur Exemple',
  ...autres,
});
const reponse = (...lignes: object[]) => lireReponse(JSON.stringify({ dsSles205: lignes }));
const liste = (session: string, ...lignes: Record<string, unknown>[]) => ({ session, ko: reponse(...lignes.map((l) => ({ ...l, subjtNm: '물리학' }))), en: reponse(...lignes) });
const LE = '2026-12-23T00:00:00.000Z';

describe('lecture de l’offre de KAIST', () => {
  it('demande ce que demande la page', () => {
    const [url, champs] = demandeListe('2026-3');
    expect(url).toMatch(/findAllEstblSubjtList\.do$/);
    expect(champs).toMatchObject({ '@d1#syy': '2026', '@d1#smtDivCd': '3', '@d1#deptCd': '806', '@d1#subjtNm': '', '@d1#': 'dmCond' });
    expect(demandeAnglais()[1]).toMatchObject({ strLocale: 'en' });
  });

  it('réunit les sections et les sessions d’un cours, sans le nom du professeur', () => {
    const { cours, sessions } = lireOffreKaist(
      [
        liste('2026-1', section('PH.1', 'General  Physics\n I'), section('PH.1', 'General Physics I', { corseDvclsNo: 'B', englSubjtYn: '1' })),
        liste('2026-3', section('PH.1', 'General Physics I', { mtltyRcognSubjcYn: '1' }), section('PH.0', 'Optics')),
      ],
      LE,
    );
    expect(sessions).toEqual(['2026-1', '2026-3']);
    expect(cours.map((c) => c.id)).toEqual(['PH.0', 'PH.1']);
    expect(cours[1]).toEqual({
      id: 'PH.1',
      titre: 'General Physics I',
      titreOriginal: '물리학',
      departement: 'Physics',
      niveau: 'premier-cycle',
      deuxCycles: true,
      type: 'Major Elective',
      credits: 3,
      heures: [3, 0],
      sessions: ['2026-1', '2026-3'],
      anglais: true,
    });
  });

  it('sépare les variantes d’un cours à sujet variable', () => {
    const { cours } = lireOffreKaist(
      [liste('2026-1', section('CS.4', 'Topics <Graph Theory >', { subjtSbtlCd: '001' }), section('CS.4', 'Topics<Startup>', { subjtSbtlCd: '002' }))],
      LE,
    );
    expect(cours.map((c) => [c.id, c.titre])).toEqual([['CS.4(001)', 'Topics 〈Graph Theory〉'], ['CS.4(002)', 'Topics 〈Startup〉']]);
    expect(titreKaist('Lab with Technology(Ⅰ) <Design>')).toBe('Lab with Technology(Ⅰ) 〈Design〉');
  });

  it('refuse deux listes qui ne se suivent pas, et un cycle inconnu', () => {
    const { ko } = liste('2026-1', section('PH.1', 'Optics'));
    expect(() => lireOffreKaist([{ session: '2026-1', ko, en: reponse(section('PH.2', 'Optics')) }], LE)).toThrow('PH.2');
    expect(() => lireOffreKaist([{ session: '2026-1', ko, en: [] }], LE)).toThrow('1 sections en coréen, 0 en anglais');
    expect(() => lireOffreKaist([liste('2026-1', section('PH.1', 'Optics', { subjtCrseDivNm: 'Other' }))], LE)).toThrow('cycle inconnu');
  });
});

const COURS: CoursOffre = {
  id: 'PH.1',
  titre: 'Optics',
  titreOriginal: '광학',
  departement: 'Department of Physics',
  niveau: 'premier-cycle',
  deuxCycles: false,
  type: 'Major Elective',
  credits: 3,
  heures: [3, 0],
  sessions: ['2026-1', '2027-1'],
  anglais: false,
};

describe('cours ouverts à un étudiant de bac en échange', () => {
  it.each([
    ['un cours de bac', {}, true],
    ['un cours de cycles supérieurs', { niveau: 'cycles-superieurs' }, false],
    ['un cours de cycles supérieurs marqué « Y »', { niveau: 'cycles-superieurs', deuxCycles: true }, true],
    ['un mémoire', { type: 'Thesis Study(Undergraduate)' }, false],
    ['un stage', { type: 'Internship' }, false],
    ['un cours sans crédit', { credits: 0 }, false],
    ['un cours de l’école de commerce de Séoul', { id: 'BIZ.50001', deuxCycles: true }, false],
    ['un cours de l’école de commerce de Daejeon', { id: 'BTM.20010' }, true],
  ] as const)('%s', (_, autres, attendu) => {
    expect(ouvertEchangeKaist({ ...COURS, ...autres })).toBe(attendu);
  });

  it('publie les cours par département, avec l’identifiant qu’ils ont déjà sur le site', () => {
    const offre = {
      universite: 'kaist-kr',
      source: { url: 'https://exemple.test/', consulteLe: LE },
      sessions: ['2026-1', '2026-3', '2027-1'],
      cours: [
        COURS,
        { ...COURS, id: 'EE.4(077)', titre: 'Topics 〈AI Safety 〉', departement: 'Art', anglais: true, sessions: ['2026-3'] },
        { ...COURS, id: 'PH.9', niveau: 'cycles-superieurs' as const },
      ],
    };
    const site = [{ id: 'EE.4(TBD)', titre: 'Sujets 〈Sûreté〉', titreOriginal: 'Special Topics 〈AI safety〉' }] as FichierCoursHotes['cours'];
    const lus = { methode: 'm', relueLe: '2026-12-23', cours: { 'PH.1': { titre: 'Optics', sigles: ['PHS1101'] }, 'EE.4(077)': { titre: 'Ancien titre', sigles: ['INF1007'] } } };
    expect(versCoursLibres(offre, site, lus).departements).toEqual([
      { nom: 'Art', cours: [{ id: 'EE.4(TBD)', titre: 'Topics 〈AI Safety 〉', credits: 3, heures: [3, 0], saisons: ['automne'], anglais: true }] },
      { nom: 'Physics', cours: [{ id: 'PH.1', titre: 'Optics', credits: 3, heures: [3, 0], saisons: ['printemps'], semblables: ['PHS1101'] }] },
    ]);
  });
});

describe.each(universitesOffre())('offre enregistrée de %s', (universite) => {
  const offre = lireOffre(universite)!;
  const ouvert = ouvertEnEchange(universite);
  const parId = new Map(offre.cours.map((c) => [c.id, c]));
  const lus = lireSemblables(universite);
  const libres = publie<FichierCoursLibres>(FICHIERS.coursLibres(universite));
  const offerts = libres.departements.flatMap((d) => d.cours);

  it('dit qui peut prendre ces cours, et d’où vient chaque phrase', () => {
    const u = UNIVERSITES[universite];
    if (!estLecteur(u)) return;
    expect(offre.source.url).toBe(u.page);
    expect(offre.regle?.url).toBe(u.regle?.url);
    expect(offre.langue?.url).toBe(u.langue?.url);
    expect(offre.sessions).toEqual([...u.sessions].sort());
    expect(u.portee.length && u.manque.length).toBeGreaterThan(20);
  });

  it('a un identifiant par cours, un cours par ligne, des sessions annoncées, et ni courriel ni champ de professeur', () => {
    const texte = readFileSync(join(DOSSIER_OFFRE, `${universite}.json`), 'utf8');
    expect(offre.universite).toBe(universite);
    expect(parId.size).toBe(offre.cours.length);
    expect(texte).toBe(texteOffre(offre));
    expect(offre.cours.flatMap((c) => c.sessions).filter((s) => !offre.sessions.includes(s))).toEqual([]);
    // « Professorship of Machine Learning » est le nom d'un département à Munich.
    expect(texte).not.toMatch(/chrgInstr|professor(?!ship of)|\S@\S+\.\w/i);
  });

  it('ne rapproche d’un cours de Poly que des cours proposés, au titre lu', () => {
    const poly = new Set(publie<CoursPolyResume[]>(FICHIERS.equivalences()).map((c) => c.sigle));
    for (const [id, { titre, sigles }] of Object.entries(lus?.cours ?? {})) {
      expect(parId.get(id)?.titre, id).toBe(titre);
      expect(ouvert(parId.get(id)!), id).toBe(true);
      expect(sigles.filter((s) => !poly.has(s)), id).toEqual([]);
    }
  });

  it('est publiée en entier, une fois par cours, sans changer les cours déjà comparés', () => {
    const { cours, coursLibres } = publie<FichierCoursHotes>(FICHIERS.coursHotes(universite));
    expect(coursLibres).toBe(true);
    expect(libres).toEqual(versCoursLibres(offre, cours, lus));
    expect(offerts.length, 'aucun cours proposé : la règle manque dans publier.ts').toBeGreaterThan(0);
    expect(offerts).toHaveLength(offre.cours.filter(ouvert).length);
    expect(new Set(offerts.map((c) => c.id)).size).toBe(offerts.length);
  });
});

it('le rapport suit les données (npm run offre)', () => {
  const texte = readFileSync(RAPPORT, 'utf8').replace(/\r\n/g, '\n');
  expect(rapportAJour(texte)).toBe(texte);
  // Il relit toutes les offres : plus de 5 s sur les machines Windows de GitHub.
}, 30_000);
