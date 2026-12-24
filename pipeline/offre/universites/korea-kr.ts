/** Korea University : les classeurs « Course Catalog » (automne 2026) et « Course List » (printemps 2026) du Global Services Center. */
import { readXlsx } from '../../readers/xlsx.js';
import { type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const AVIS = 'https://gsc.korea.ac.kr/gsc/ExchangeVisitingProgram/Notice/Notice.do';
const fichier = (article: number, piece: number): string => `${AVIS}?mode=download&articleNo=${article}&attachNo=${piece}&totalNoticeYn=&totalBoardNo=`;
const AUTOMNE_BAC = fichier(1587482, 324852);
const AUTOMNE_CYCLES_SUP = fichier(1587482, 324855);
const PRINTEMPS = fichier(811985, 316930);

export type Niveau = CoursOffre['niveau'];
type Rangee = readonly (string | undefined)[];

/** Les colonnes, telles que nommées dans le classeur d'automne (coréen) puis dans celui du printemps (anglais). */
const COLONNES = {
  session: [['학기'], ['Term']],
  annee: [['학년도'], ['Year']],
  campus: [['캠퍼스'], ['Campus']],
  college: [['대학', '대학원명'], ['College']],
  departement: [['학과', '소속학과(전공)명'], []],
  code: [['학수번호'], ['Course Code']],
  groupe: [['분반'], ['Section']],
  titreOriginal: [['교과목명'], ['Course Title (KOR)']],
  titre: [['교과목명(영문)'], ['Course Title (ENG)']],
  credits: [['학점'], ['Credits']],
  cours: [['이론'], []],
  labo: [['실습'], []],
  anglais: [['영어강의'], []],
  categorie: [['이수구분'], []],
} as const;
type Cle = keyof typeof COLONNES;

export interface Ligne extends Record<Cle, string> {
  anglaisPublie: boolean;
}

/** Les rangées d'une feuille, par nom de colonne. Un autre campus que Séoul ou un en-tête absent arrête la lecture. */
export function lireLignes(rangees: readonly Rangee[]): Ligne[] {
  const entete = Array.from(rangees[0] ?? [], (c) => net(c ?? ''));
  const rang = Object.fromEntries(
    Object.entries(COLONNES).map(([cle, noms]) => [cle, entete.findIndex((h) => (noms.flat() as string[]).includes(h))]),
  ) as Record<Cle, number>;
  for (const cle of ['session', 'annee', 'code', 'titre', 'titreOriginal', 'credits', 'college', 'campus'] as const) {
    if (rang[cle] < 0) throw new Error(`Korea : colonne ${cle} absente`);
  }
  return rangees.slice(1).flatMap((r) => {
    const l = Object.fromEntries(Object.keys(COLONNES).map((cle) => [cle, net(r?.[rang[cle as Cle]] ?? '')])) as Record<Cle, string>;
    if (!l.code) return [];
    if (!['서울', 'Seoul'].includes(l.campus)) throw new Error(`Korea : campus inconnu ${l.campus}`);
    const anglaisPublie = l.anglais === '●' || /\(English\)$/i.test(l.titre);
    return [{ ...l, titre: net(l.titre.replace(/\s*\(English\)$/i, '')), titreOriginal: net(l.titreOriginal.replace(/\s*\((영강|외국어강의)\)$/, '')), anglaisPublie }];
  });
}

/** « 2026 » + « 2학기 » (ou « 2 ») : automne 2026 ; « 1 » : printemps. */
export function sessionDe(annee: string, semestre: string): string {
  const s = /^([12])(학기)?$/.exec(semestre)?.[1];
  if (!s || !/^\d{4}$/.test(annee)) throw new Error(`Korea : session inconnue ${annee} ${semestre}`);
  return `${annee}-${s === '1' ? 1 : 3}`;
}

/**
 * Nom anglais de chaque collège. Le classeur d'automne ne le donne qu'en coréen : on reprend le nom anglais que les feuilles
 * de printemps (2024 à 2026) écrivent pour les mêmes codes, à la majorité. Sans code commun, le nom coréen reste.
 */
export function nomsAnglais(automne: readonly Ligne[], printemps: readonly Ligne[]): Map<string, string> {
  const parCode = new Map(printemps.map((l) => [l.code, l.college]));
  const votes = new Map<string, Map<string, number>>();
  for (const l of automne) {
    const anglais = parCode.get(l.code);
    if (!anglais) continue;
    const v = votes.get(l.college) ?? new Map<string, number>();
    votes.set(l.college, v.set(anglais, (v.get(anglais) ?? 0) + 1));
  }
  return new Map([...votes].map(([coreen, v]) => [coreen, [...v].sort((a, b) => b[1] - a[1])[0]![0]]));
}

/**
 * Un cours par rangée. Un code dont les groupes d'une même session portent des titres différents est un cours à sujet
 * variable : « CODE(groupe) ».
 */
export function enCours(lignes: readonly Ligne[], niveau: Niveau, noms: ReadonlyMap<string, string>, variables: ReadonlySet<string>): CoursOffre[] {
  return lignes.map((l) => {
    const variable = variables.has(l.code);
    return coursOffert({
      id: variable ? `${l.code}(${l.groupe})` : l.code,
      titre: variable ? `Special Topics 〈${l.titre || l.titreOriginal}〉` : l.titre || l.titreOriginal,
      titreOriginal: l.titreOriginal,
      // Au niveau supérieur, le collège d'automne est « 대학원 » (Graduate School) : le département est plus utile.
      departement: l.college === '대학원' ? l.departement : (noms.get(l.college) ?? l.college),
      niveau,
      // Seule la catégorie « 교직 » (formation des maîtres) est gardée : la règle ferme ces cours, même hors du collège d’éducation.
      type: l.categorie.startsWith('교직') ? l.categorie : null,
      credits: nombre(l.credits),
      heures: [nombre(l.cours) ?? 0, nombre(l.labo) ?? 0],
      sessions: [sessionDe(l.annee, l.session)],
      anglais: l.anglaisPublie,
    });
  });
}

/** Les codes dont une même session donne au moins deux titres. */
export function sujetsVariables(lignes: readonly Ligne[]): Set<string> {
  const titres = new Map<string, Set<string>>();
  for (const l of lignes) {
    const cle = `${l.annee} ${l.session} ${l.code}`;
    titres.set(cle, (titres.get(cle) ?? new Set()).add(l.titre.toUpperCase()));
  }
  return new Set([...titres].filter(([, t]) => t.size > 1).map(([cle]) => cle.split(' ')[2]!));
}

/**
 * Fermés aux étudiants en échange de bac, d'après la règle. « Teacher Education » est lu comme les cours de formation des
 * maîtres (catégorie 교직, « 교직(비사대) » comprise), pas tout le collège d'éducation ; la pharmacie et Sejong n'apparaissent
 * pas dans les classeurs. Les stages (« 현장실습 », en anglais « Field Education » ou « Field Work ») ne sont pas des cours libres.
 */
const COLLEGES_FERMES = ['의과대학', '간호대학', '약학대학', '법학전문대학원(관)', '교직팀(관)', '디자인조형학부', '스마트모빌리티학부'];
/** Le même collège peut être nommé en anglais, et certains départements fermés ne se reconnaissent qu'à leur code. */
const CODES_FERMES = /^(PMED|MEDI|NRSG|PHAR|JURA|SEDU|CYDF|ARDE|MOBI|COMM|SEMI)\d/;

export function ouvertEchange(c: Pick<CoursOffre, 'id' | 'titre' | 'titreOriginal' | 'type' | 'niveau' | 'credits' | 'departement'>): boolean {
  return (
    c.niveau === 'premier-cycle' &&
    c.credits !== 0 &&
    !CODES_FERMES.test(c.id) &&
    !COLLEGES_FERMES.includes(c.departement) &&
    !c.type?.startsWith('교직') &&
    !c.titreOriginal.startsWith('현장실습') &&
    !/^COOP\d|INTERNSHIP|INDEPENDENT STUDY|\bTHESIS\b/i.test(`${c.id} ${c.titre}`)
  );
}

const lecteur: LecteurOffre = {
  universite: 'korea-kr',
  page: `${AVIS}?mode=view&articleNo=1587482`,
  sessions: ['2026-1', '2026-3'],
  regle: {
    texte:
      'Medicine, Nursing, Pharmacy, Law, Teacher Education, Cyber Defense, Art & Design, Smart Mobility, Communications Engineering, Semiconductor Engineering, and all courses at Sejong Campus are NOT AVAILABLE to exchange students.',
    url: fichier(1586044, 323613),
  },
  portee:
    'Classeurs officiels du bureau des échanges : le catalogue complet de l’automne 2026 (1er cycle et cycles supérieurs, campus de Séoul) et la liste du printemps 2026 (surtout les cours en anglais et les cours de coréen).',
  manque:
    'La liste du printemps 2027 n’est annoncée que pour la mi-janvier 2027, et celle du printemps 2026 ne contient pas les cours donnés en coréen. Les classeurs ne disent pas quels cours sont marqués « X » (ouverts à l’échange) sur le site d’inscription, et des cours peuvent être fermés en plus de ceux de la règle.',
  collecter: async (acces) => {
    const classeur = async (url: string) => readXlsx((await acces.lire(url)).corps);
    const [bac] = await classeur(AUTOMNE_BAC);
    const [sup] = await classeur(AUTOMNE_CYCLES_SUP);
    const printemps = await classeur(PRINTEMPS);
    const feuilles = printemps.filter((f) => /^(Undergrad|Grad)_20\d\d (Spring|Fall)$/.test(f.name));
    const feuille = (nom: string) => {
      const f = printemps.find((x) => x.name === nom);
      if (!f) throw new Error(`Korea : feuille ${nom} absente`);
      return lireLignes(f.rows);
    };
    const lots: [Ligne[], Niveau][] = [
      [feuille('Undergrad_2026 Spring'), 'premier-cycle'],
      [feuille('Grad_2026 Spring'), 'cycles-superieurs'],
      [lireLignes(bac!.rows), 'premier-cycle'],
      [lireLignes(sup!.rows), 'cycles-superieurs'],
    ];
    // Les noms de la feuille du printemps 2026 l'emportent ; les autres ne servent qu'aux collèges qu'elle ne nomme pas.
    const automne = [...lots[2]![0], ...lots[3]![0]];
    const noms = new Map([
      ...nomsAnglais(automne, feuilles.flatMap((f) => lireLignes(f.rows))),
      ...nomsAnglais(automne, [...lots[0]![0], ...lots[1]![0]]),
    ]);
    const variables = sujetsVariables(lots.flatMap(([l]) => l));
    return lots.flatMap(([l, niveau]) => enCours(l, niveau, noms, variables));
  },
  ouvert: ouvertEchange,
};
export default lecteur;
