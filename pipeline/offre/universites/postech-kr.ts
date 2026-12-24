/** POSTECH : liste publique des cours (plms.postech.ac.kr/local/ubion/course/lists.php), par département et par cycle. */
import * as cheerio from 'cheerio';
import { type Acces, type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const LISTE = 'https://plms.postech.ac.kr/local/ubion/course/lists.php';
/** Le paramètre `lang=en` met la session en anglais (titres et départements) ; `lang=all` ne filtre pas la langue des cours. */
const ANGLAIS = `${LISTE}?lang=en`;
/** Codes de la liste : 10 = 1er semestre (printemps), 20 = 2e semestre (automne). Les plus récents publiés. */
const SEMESTRES = [
  { session: '2026-3', annee: '2026', semestre: '20' },
  { session: '2027-1', annee: '2027', semestre: '10' },
] as const;
/** Filtre officiel « 학부 구분 » : U = 학부 (premier cycle), G = 대학원 (cycles supérieurs). */
const CYCLES = [
  { code: 'U', niveau: 'premier-cycle' },
  { code: 'G', niveau: 'cycles-superieurs' },
] as const;

export interface Ligne {
  code: string;
  groupe: string;
  titre: string;
  type: string;
  anglais: boolean;
  /** Heures de cours et de laboratoire, puis crédits (« 3-0-3 »). */
  heures: [number, number];
  credits: number | null;
}

/** Les lignes d'une page de la liste. La dernière colonne (professeur) n'est pas lue. */
export function lireListe(html: string): Ligne[] {
  const $ = cheerio.load(html);
  const lignes: Ligne[] = [];
  $('table.table-coursemos tbody tr').each((_, tr) => {
    const c = $(tr).children('td');
    if (c.length < 8) return; // « Aucun cours trouvé »
    const texte = (i: number) => net(c.eq(i).text());
    const langue = texte(4);
    if (!['EN', 'KO', ''].includes(langue)) throw new Error(`langue inconnue : ${langue}`);
    const charge = texte(7);
    const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(charge);
    if (!m && charge !== '') throw new Error(`charge inconnue : ${charge}`);
    lignes.push({
      code: texte(0),
      groupe: texte(1),
      titre: texte(2),
      type: texte(3),
      anglais: langue === 'EN',
      heures: m ? [Number(m[1]), Number(m[2])] : [0, 0],
      credits: m ? nombre(m[3]) : null,
    });
  });
  return lignes;
}

async function toutesLesPages(acces: Acces, url: string, entete: string): Promise<Ligne[]> {
  const lignes: Ligne[] = [];
  let derniere = 1;
  for (let p = 1; p <= derniere; p++) {
    const { texte } = await acces.lire(p === 1 ? url : `${url}&page=${p}`);
    if (!texte.includes(`<th>${entete}`)) throw new Error(`page dans la mauvaise langue ou sans liste : ${url} page ${p}`);
    for (const n of texte.matchAll(/data-pagenum="(\d+)"/g)) derniere = Math.max(derniere, Number(n[1]));
    lignes.push(...lireListe(texte));
  }
  return lignes;
}

/** « code/groupe » : la même clé dans les deux langues de la liste. */
const cle = (l: Ligne) => `${l.code}/${l.groupe}`;

export interface Semestre {
  session: string;
  departements: readonly { nom: string; lignes: readonly Ligne[] }[];
  /** Titre original et cycle de chaque « code/groupe ». */
  coreen: ReadonlyMap<string, { titre: string; niveau: CoursOffre['niveau'] }>;
}

/** Sujet à la carte : « ST: … », « AT: … », « 특론: … », « AT(…) ». */
const SUJET = /^(ST|AT)\s*[:(]|^특론/;

/**
 * Un code à sujet variable : des titres différents dans un même semestre, ou d'un semestre à l'autre pour un sujet à la carte
 * (un simple changement de titre ne sépare pas). Chaque groupe est alors un cours, « CODE(groupe) » ; si le même groupe change
 * de sujet d'un semestre à l'autre, la session le distingue.
 */
export function assembler(semestres: readonly Semestre[]): CoursOffre[] {
  const lus = semestres.flatMap(({ session, departements, coreen }) =>
    departements.flatMap(({ nom, lignes }) =>
      lignes.map((l) => {
        const ko = coreen.get(cle(l));
        if (!ko) throw new Error(`cours sans cycle publié : ${cle(l)}`);
        return { session, nom, l, ko };
      }),
    ),
  );
  const ajouter = (m: Map<string, Set<string>>, k: string, v: string) => m.set(k, (m.get(k) ?? new Set()).add(v));
  const parSemestre = new Map<string, Set<string>>();
  const parCode = new Map<string, Set<string>>();
  const parGroupe = new Map<string, Set<string>>();
  const sujets = new Set<string>();
  for (const { session, l, ko } of lus) {
    ajouter(parSemestre, `${session} ${l.code}`, l.titre);
    ajouter(parCode, l.code, l.titre);
    ajouter(parGroupe, cle(l), l.titre);
    if (SUJET.test(l.titre) || SUJET.test(ko.titre)) sujets.add(l.code);
  }
  const variables = new Set(lus.filter(({ session, l }) => parSemestre.get(`${session} ${l.code}`)!.size > 1).map(({ l }) => l.code));
  for (const [code, titres] of parCode) if (titres.size > 1 && sujets.has(code)) variables.add(code);
  return lus.map(({ session, nom, l, ko }) => {
    const groupe = parGroupe.get(cle(l))!.size > 1 ? `${l.groupe}/${session}` : l.groupe;
    return coursOffert({
      id: variables.has(l.code) ? `${l.code}(${groupe})` : l.code,
      titre: l.titre,
      titreOriginal: ko.titre,
      departement: nom,
      niveau: ko.niveau,
      type: l.type || null,
      credits: l.credits,
      heures: l.heures,
      sessions: [session],
      anglais: l.anglais,
    });
  });
}

function lireDepartements(html: string): { id: string; nom: string }[] {
  const $ = cheerio.load(html);
  const departements = $('select[name="dept"] option')
    .toArray()
    .map((o) => ({ id: $(o).attr('value') ?? '', nom: net($(o).text()) }))
    .filter((d) => d.id !== '');
  if (departements.length === 0) throw new Error('liste des départements introuvable');
  return departements;
}

async function collecter(acces: Acces): Promise<CoursOffre[]> {
  // 1. En coréen (langue par défaut de la session) : titre original et cycle de chaque groupe.
  const coreens = new Map<string, Map<string, { titre: string; niveau: CoursOffre['niveau'] }>>();
  for (const { session, annee, semestre } of SEMESTRES) {
    const parGroupe = new Map<string, { titre: string; niveau: CoursOffre['niveau'] }>();
    for (const { code, niveau } of CYCLES) {
      const url = `${LISTE}?year=${annee}&semester=${semestre}&dept=&groupcode=${code}&lang=all`;
      for (const l of await toutesLesPages(acces, url, '학수번호')) parGroupe.set(cle(l), { titre: l.titre, niveau });
    }
    coreens.set(session, parGroupe);
  }
  // 2. En anglais, département par département (la liste ne nomme le département que par ce filtre).
  acces.ouvrir(ANGLAIS);
  const semestres: Semestre[] = [];
  for (const { session, annee, semestre } of SEMESTRES) {
    // La liste des départements change d'un semestre à l'autre.
    const departements = lireDepartements((await acces.lire(`${ANGLAIS}&year=${annee}&semester=${semestre}`)).texte);
    const parDepartement: { nom: string; lignes: Ligne[] }[] = [];
    for (const { id, nom } of departements) {
      const url = `${LISTE}?year=${annee}&semester=${semestre}&dept=${id}&lang=all`;
      parDepartement.push({ nom, lignes: await toutesLesPages(acces, url, 'Course No.') });
    }
    const coreen = coreens.get(session)!;
    const vus = new Set(parDepartement.flatMap((d) => d.lignes.map(cle)));
    const manquants = [...coreen.keys()].filter((k) => !vus.has(k));
    if (manquants.length > 0) throw new Error(`${session} : ${manquants.length} groupes sans département : ${manquants.slice(0, 10).join(', ')}`);
    semestres.push({ session, departements: parDepartement, coreen });
  }
  return assembler(semestres);
}

/** Mémoire, recherche individuelle, stage : pas un cours libre. « \bthesis » épargne « Synthesis » ; la liste écrit aussi « Traning ». */
const HORS_COURS =
  /research (participation|project|involvement)|(senior|undergraduate|doctoral|master'?s) research|^physics research|independent (study|research)|individual (study|research)|field trai?ning|intern(ship)?\b|\bthesis\b|dissertation/i;

const lecteur: LecteurOffre = {
  universite: 'postech-kr',
  page: ANGLAIS,
  regle: {
    texte: 'Subject to completion of pre-requisite courses, POSTECH does not have any restriction between cross-faculty or cross-level',
    url: 'https://international.postech.ac.kr/user/admission/exchange/html/03.do',
  },
  sessions: SEMESTRES.map((s) => s.session),
  portee:
    "La liste publique des cours de POSTECH, tous les départements et les deux cycles, pour l'automne 2026 et le printemps 2027. Les titres anglais, les crédits, la langue et la catégorie viennent de cette liste.",
  manque:
    "Les préalables s'appliquent et ne sont pas lus. La liste ne dit pas les places offertes aux étudiants en échange ; les cours donnés en coréen sont compris, marqués comme n'étant pas en anglais. Un cours manque : « ST: Engineering ethics and communication » (CITE700B, automne 2026), qui porte le même code et le même groupe qu'un autre.",
  collecter,
  ouvert: (c) => c.credits !== 0 && !/^research/i.test(c.type ?? '') && !HORS_COURS.test(c.titre),
};
export default lecteur;
