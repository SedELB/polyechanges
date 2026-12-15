// Collecte des cours des universités partenaires pour le MVP : `npm run cours-hotes`.
// - Listes publiées : KAIST, Korea University et POSTECH depuis la base locale (data/polyechanges.sqlite) ; SNU depuis
//   l'export de la branche nuit/partenaires, « tel que publié le 2026-11-12 » (pages enregistrées absentes de ce poste).
// - Descriptions : KAIST depuis la base (pages des départements) ; Korea, POSTECH et SNU depuis les pages officielles,
//   téléchargées poliment une seule fois (copies brutes dans DOSSIER_COPIES_HOTES, réutilisées ensuite).
// Écrit data/mvp/cours-hotes/<universite>.json (versionné) et la preuve des descriptions introuvables.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dirname } from 'node:path';
import { createPoliteFetcher, type PoliteFetcher } from '../../fetch/politeFetch.js';
import { snapshotText } from '../../provenance/snapshotText.js';
import {
  DESCRIPTIONS_NOMINATIVES,
  DOSSIER_COLLECTE_HOTES,
  DOSSIER_COPIES_HOTES,
  PREUVE_DESCRIPTIONS,
  TEXTES_HORS_GIT,
  UNIVERSITES_RETENUES,
} from '../config.js';
import { copieDe, type CopieBrute } from '../partenaires/copies.js';
import {
  type CollecteHotes,
  type CoursCollecte,
  type DescriptionCollectee,
  niveauPublie,
} from '../partenaires/coursHotes.js';
import {
  type DescriptionLue,
  langue,
  lireCatalogueSnu,
  lireCurriculumSnuEce,
  lireFichePostech,
  lireFichesSnuCse,
  lireTableauKorea,
} from '../partenaires/descriptions.js';
import { rapportDescriptions, type PageLue } from '../partenaires/preuveDescriptions.js';

const BASE = 'data/polyechanges.sqlite';
const EXPORT_SNU = 'nuit/partenaires:site/public/data/host-courses.json';
const SNU_PUBLIE_LE = '2026-11-12';

/** Pages officielles de Korea University qui publient des descriptions (tableaux par code). */
const PAGES_KOREA = [
  'https://ee.korea.ac.kr/eng/academics/courses.html',
  'https://math.korea.edu/math_en/undergraduate/course.do',
  'https://math.korea.edu/math_en/undergraduate/major.do',
  'https://cs.korea.edu/en_cs/under/computer_course.do',
];

/** Pages officielles de SNU, dans l'ordre de préférence : pages actuelles des départements, puis catalogues 2020. */
const PAGES_SNU_CSE = [
  'https://cse.snu.ac.kr/en/academics/undergraduate/courses',
  'https://cse.snu.ac.kr/en/academics/graduate/courses',
];
const PAGES_SNU_ECE = [
  'https://ece.snu.ac.kr/en/academics/undergraduate/curriculum',
  'https://ece.snu.ac.kr/en/academics/graduate/curriculum',
];
const CATALOGUES_SNU = [
  'Computer_Science_and_Engineering.pdf',
  'Computer_Science_and_Engineering_grad.pdf',
  'Electrical_and_Computer_Engineering.pdf',
  'Electrical_Engineering_grad.pdf',
  'Mathematical_Sciences.pdf',
  'Mathmatical_Science_grad.pdf',
  'Statistics.pdf',
  'Statistics_grad.pdf',
].map((f) => `https://en-cdn.snu.ac.kr/webdata/uploads/eng/file/2020/02/${f}`);

/**
 * Fiches de la page d'informatique de SNU dont la version anglaise porte un autre cours que la version coréenne :
 * la description coréenne, qui porte le titre publié du cours, est gardée.
 */
const SNU_CSE_FICHE_COREENNE: Record<string, string> = {
  'M2177.004300': 'fiche anglaise « Topics in Computer Systems », fiche coréenne « 딥러닝의 기초 » (titre publié du cours)',
};

const fiche = (url: string): string =>
  `https://plms.postech.ac.kr/local/ubion/course/syllabusV.php?id=${new URL(url).searchParams.get('id')}`;

interface Ligne {
  code: string;
  title: string;
  description: string;
  outline: string | null;
  credits: number | null;
  contact_hours: number | null;
  level: string;
  source_url: string;
  fetched_at: string | null;
  sha256: string | null;
}

interface Provenance {
  url: string;
  retrievedAt: string;
}

function lignesBase(db: DatabaseSync, universite: string): Ligne[] {
  return db
    .prepare(
      `select h.code, h.title, h.description, h.outline, h.credits, h.contact_hours, h.level, h.source_url,
              s.fetched_at, s.sha256
         from host_courses h left join snapshots s on s.id = h.snapshot_id
        where h.university_id = ? and h.active = 1 order by h.code`,
    )
    .all(universite) as unknown as Ligne[];
}

/** Provenance de chaque cours dans la saisie d'où la base a été remplie (Korea, POSTECH : pas d'instantané en base). */
function provenancesSaisie(universite: string): Map<string, Provenance> {
  const saisie = JSON.parse(readFileSync(`data/manual/${universite}.json`, 'utf8')) as { code: string; provenance: Provenance }[];
  return new Map(saisie.map((c) => [c.code, c.provenance]));
}

const heures = (h: number | null): string | null => (h === null ? null : String(h));

class Lecteur {
  readonly pages: PageLue[] = [];
  constructor(private readonly fetcher: PoliteFetcher | null) {}

  /** Copie brute (téléchargée poliment si absente) et son texte ; `null` si la page ne répond pas. */
  async lire(universite: string, url: string): Promise<{ copie: CopieBrute; corps: Buffer; lignes: string[]; pages: string[][] } | null> {
    try {
      const { copie, corps } = await copieDe(url, DOSSIER_COPIES_HOTES, this.fetcher);
      const pages = await snapshotText(corps, copie.contentType);
      return { copie, corps, pages, lignes: pages.flat() };
    } catch (e) {
      this.pages.push({ universite, url, consulteLe: null, sha256: null, lues: 0, erreur: (e as Error).message });
      return null;
    }
  }

  noter(universite: string, copie: CopieBrute, lues: number): void {
    this.pages.push({ universite, url: copie.url, consulteLe: copie.consulteLe, sha256: copie.sha256, lues, erreur: null });
  }
}

function decrire(lue: DescriptionLue, copie: CopieBrute): DescriptionCollectee {
  return {
    texte: lue.texte,
    plan: lue.plan,
    langue: langue(lue.texte),
    source: { url: copie.url, consulteLe: copie.consulteLe, sha256: copie.sha256 },
  };
}

/** Descriptions lues sur des pages à tableaux, la première page qui publie un code l'emporte. */
async function parPages(
  lecteur: Lecteur,
  universite: string,
  urls: readonly string[],
  lire: (l: { corps: Buffer; lignes: string[]; pages: string[][] }) => DescriptionLue[],
): Promise<Map<string, DescriptionCollectee>> {
  const parCode = new Map<string, DescriptionCollectee>();
  for (const url of urls) {
    const page = await lecteur.lire(universite, url);
    if (!page) continue;
    const lues = lire(page);
    lecteur.noter(universite, page.copie, lues.length);
    for (const l of lues) if (!parCode.has(l.code)) parCode.set(l.code, decrire(l, page.copie));
  }
  return parCode;
}

async function kaist(db: DatabaseSync): Promise<CoursCollecte[]> {
  return lignesBase(db, 'kaist-kr').map((l) => {
    if (!l.fetched_at || !l.sha256) throw new Error(`KAIST ${l.code} : pas d'instantané en base`);
    const source = { url: l.source_url, consulteLe: l.fetched_at };
    const texte = l.description.trim();
    return {
      code: l.code,
      titre: l.title,
      credits: l.credits,
      heures: heures(l.contact_hours),
      niveau: niveauPublie(l.level),
      source,
      description:
        texte.length >= 20
          ? { texte, plan: l.outline, langue: langue(texte), source: { ...source, sha256: l.sha256 } }
          : null,
    };
  });
}

async function korea(db: DatabaseSync, lecteur: Lecteur): Promise<CoursCollecte[]> {
  const provenances = provenancesSaisie('korea-kr');
  const descriptions = await parPages(lecteur, 'korea-kr', PAGES_KOREA, (p) => lireTableauKorea(p.lignes));
  return lignesBase(db, 'korea-kr').map((l) => {
    const p = provenances.get(l.code);
    if (!p) throw new Error(`Korea ${l.code} : absent de data/manual/korea-kr.json`);
    return {
      code: l.code,
      titre: l.title,
      credits: l.credits,
      heures: heures(l.contact_hours),
      niveau: niveauPublie(l.level),
      source: { url: p.url, consulteLe: p.retrievedAt },
      description: descriptions.get(l.code) ?? null,
    };
  });
}

async function postech(db: DatabaseSync, lecteur: Lecteur): Promise<CoursCollecte[]> {
  const provenances = provenancesSaisie('postech-kr');
  const cours: CoursCollecte[] = [];
  for (const l of lignesBase(db, 'postech-kr')) {
    const p = provenances.get(l.code);
    if (!p) throw new Error(`POSTECH ${l.code} : absent de data/manual/postech-kr.json`);
    const page = await lecteur.lire('postech-kr', fiche(l.source_url));
    const lue = page ? lireFichePostech(l.code, page.lignes) : null;
    if (page) lecteur.noter('postech-kr', page.copie, lue ? 1 : 0);
    cours.push({
      code: l.code,
      titre: l.title,
      credits: l.credits,
      heures: heures(l.contact_hours),
      niveau: niveauPublie(l.level),
      source: { url: p.url, consulteLe: p.retrievedAt },
      // Fiche de cours : texte et plan restent dans la copie brute (data/raw), relus par npm run donnees.
      description: page && lue ? horsGit(decrire(lue, page.copie)) : null,
    });
  }
  return cours;
}

function horsGit({ texte: _texte, plan: _plan, ...reste }: DescriptionCollectee): DescriptionCollectee {
  return reste;
}

interface CoursExport {
  universityId: string;
  code: string;
  title: string;
  credits: number | null;
  contactHours: number | null;
  level: string;
  sourceUrl: string;
}

async function snu(lecteur: Lecteur): Promise<CoursCollecte[]> {
  const publies = (JSON.parse(execFileSync('git', ['show', EXPORT_SNU], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as CoursExport[])
    .filter((c) => c.universityId === 'snu-kr');
  const cse = await parPages(lecteur, 'snu-kr', PAGES_SNU_CSE, (p) =>
    lireFichesSnuCse(p.corps.toString('utf8')).flatMap((f) => {
      const coreenne = f.code in SNU_CSE_FICHE_COREENNE || f.en.description.trim().length < 20;
      const texte = (coreenne ? f.ko.description : f.en.description).trim();
      return texte.length >= 20 ? [{ code: f.code, texte, plan: null }] : [];
    }),
  );
  const ece = await parPages(lecteur, 'snu-kr', PAGES_SNU_ECE, (p) => lireCurriculumSnuEce(p.lignes));
  const catalogues = await parPages(lecteur, 'snu-kr', CATALOGUES_SNU, (p) => lireCatalogueSnu(p.pages));
  return publies
    .map((c) => ({
      code: c.code,
      titre: c.title,
      credits: c.credits,
      heures: heures(c.contactHours),
      niveau: niveauPublie(c.level),
      source: { url: c.sourceUrl, consulteLe: SNU_PUBLIE_LE },
      description: cse.get(c.code) ?? ece.get(c.code) ?? catalogues.get(c.code) ?? null,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

async function main(): Promise<void> {
  const horsLigne = process.argv.includes('--hors-ligne');
  const lecteur = new Lecteur(horsLigne ? null : createPoliteFetcher({ minDelayMs: 4000 }));
  const db = new DatabaseSync(BASE, { readOnly: true });
  const collectes: CollecteHotes[] = [
    { universite: 'kaist-kr', cours: await kaist(db) },
    { universite: 'korea-kr', cours: await korea(db, lecteur) },
    { universite: 'postech-kr', cours: await postech(db, lecteur) },
    { universite: 'snu-kr', cours: await snu(lecteur) },
  ];
  if (collectes.map((c) => c.universite).join() !== UNIVERSITES_RETENUES.join()) throw new Error('Universités inattendues');
  // Descriptions nominatives : texte écrit dans data/raw, seuls l'adresse, la date et le sha256 sont versionnés.
  const textesHorsGit: Record<string, { texte: string; plan: string | null }> = {};
  for (const c of collectes) {
    for (const code of DESCRIPTIONS_NOMINATIVES[c.universite] ?? []) {
      const x = c.cours.find((y) => y.code === code);
      if (!x?.description?.texte) throw new Error(`${c.universite} ${code} : description nominative introuvable`);
      textesHorsGit[`${c.universite} ${code}`] = { texte: x.description.texte, plan: x.description.plan ?? null };
      x.description = horsGit(x.description);
    }
  }
  writeFileSync(TEXTES_HORS_GIT, `${JSON.stringify(textesHorsGit, null, 2)}\n`);
  for (const c of collectes) {
    const chemin = `${DOSSIER_COLLECTE_HOTES}/${c.universite}.json`;
    mkdirSync(dirname(chemin), { recursive: true });
    writeFileSync(chemin, `${JSON.stringify(c, null, 2)}\n`);
    const n = c.cours.filter((x) => x.description).length;
    console.log(`${c.universite} : ${c.cours.length} cours, ${n} avec description`);
  }
  writeFileSync(PREUVE_DESCRIPTIONS, rapportDescriptions(collectes, lecteur.pages, SNU_CSE_FICHE_COREENNE));
  console.log(`preuve : ${PREUVE_DESCRIPTIONS}`);
}

await main();
