/**
 * Lit les catalogues officiels des universités d'Asie que le premier site n'avait pas lues : `npm run lire-asie`
 * (ou `npm run lire-asie -- vinuniversity-vn`). Copies brutes dans data/raw/mvp-cours-hotes/<universite>/, une seule
 * fois par adresse ; écrit data/mvp/cours-hotes/<universite>.json. Les sites sont lus en parallèle, chacun lentement.
 */
import { join } from 'node:path';
import * as cheerio from 'cheerio';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { snapshotText } from '../../provenance/snapshotText.js';
import { ecrireJson } from '../commun.js';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_COPIES_HOTES, UNIVERSITES_LUES } from '../config.js';
import { copieDe } from '../partenaires/copies.js';
import type { CoursCollecte } from '../partenaires/coursHotes.js';
import { langueDe } from '../partenaires/descriptions.js';
import * as lecteurs from '../partenaires/lecteursAsie.js';
import { lireFeuille } from '../partenaires/xlsx.js';

type Universite = (typeof UNIVERSITES_LUES)[number];
interface Page {
  corps: Buffer;
  consulteLe: string;
  sha256: string;
}
type Lire = (url: string) => Promise<Page>;
/** `url` : page que l'étudiant peut ouvrir (elle diffère de l'adresse lue pour IIT Bombay). */
type Lu = lecteurs.CoursLuAsie & { url: string; page: Page };

const avec = (cours: readonly lecteurs.CoursLuAsie[], url: string, page: Page): Lu[] => cours.map((c) => ({ ...c, url, page }));
const pagesPdf = (p: Page): Promise<string[][]> => snapshotText(p.corps, 'application/pdf');

async function deChaquePage(urls: readonly string[], lire: Lire, lecteur: (page: Page) => lecteurs.CoursLuAsie[]): Promise<Lu[]> {
  const lus: Lu[] = [];
  for (const url of urls) {
    const page = await lire(url);
    lus.push(...avec(lecteur(page), url, page));
  }
  return lus;
}

const IITB = 'https://www.cse.iitb.ac.in/academics/courses';
const IITG = 'https://www.iitg.ac.in/cse/';
const UM = 'https://fsktm.um.edu.my/fsktm/doc/';

const COLLECTES: Record<Universite, (lire: Lire) => Promise<Lu[]>> = {
  'nanyang-technological-university-sg': (lire) => {
    const annees = ['CSC', 'CE', 'DSAI', 'EEE', 'IEM', 'MATH', 'MACS'].flatMap((p) => [1, 2, 3, 4].map((a) => `${p};;${a};F`));
    const urls = ['2026_1', '2026_2'].flatMap((s) =>
      annees.map((a) => `https://wis.ntu.edu.sg/webexe/owa/AUS_SUBJ_CONT.main_display1?acadsem=${s}&r_course_yr=${a}&r_subj_code=&boption=CLoad&acad=2026&semester=${s.slice(-1)}`),
    );
    return deChaquePage(urls, lire, (p) => lecteurs.lireNtuSg(new TextDecoder('windows-1252').decode(p.corps)));
  },
  'singapore-university-of-technology-and-design-sg': async (lire) => {
    const plan = await lire('https://www.sutd.edu.sg/istd/course-sitemap.xml');
    const $ = cheerio.load(plan.corps.toString(), { xml: true });
    const urls = $('url > loc').toArray().map((l) => $(l).text().trim());
    const lus: Lu[] = [];
    for (const url of urls.filter((u) => /\/course\/\d{2}-\d{3}/.test(u))) {
      // Le plan du site garde l'adresse de cours retirés.
      const page = await lire(url).catch((e: unknown) => {
        if (/HTTP 404/.test(String(e))) return null;
        throw e;
      });
      const cours = page && lecteurs.lireSutd(page.corps.toString());
      if (page && cours) lus.push({ ...cours, url, page });
    }
    return lus;
  },
  'indian-institute-of-technology-delhi-iit-delhi-in': (lire) =>
    deChaquePage(['CO', 'EL', 'MT'].map((d) => `https://curriculum.iitd.ac.in/coursesbyau.php?au=${d}`), lire, (p) => lecteurs.lireIitDelhi(p.corps.toString())),
  'indian-institute-of-technology-guwahati-iit-guwahati-in': async (lire) => {
    const lus: Lu[] = [];
    for (const liste of ['btechcsecoursestructure2025onwards.php', 'btechcsecoursestructure2018onwards.php', 'ELECTIVE_COURSE']) {
      const page = await lire(IITG + liste);
      for (const { lien, ...c } of lecteurs.lireListeIitGuwahati(page.corps.toString())) {
        const url = new URL(lien, IITG).href.replace('://iitg.', '://www.iitg.');
        // Les cours d'autres départements n'ont pas de fiche sur ce site.
        if (!url.startsWith(IITG)) continue;
        const fiche = await lire(url);
        lus.push(...avec([{ ...c, niveau: liste === 'ELECTIVE_COURSE' ? null : c.niveau, description: lecteurs.lireFicheIitGuwahati(fiche.corps.toString()), plan: null }], url, fiche));
      }
    }
    return lus;
  },
  'indian-institute-of-technology-bombay-iit-bombay-in': async (lire) => {
    const lus = await deChaquePage(['all', 'autumn', 'spring'].map((s) => `https://www.cse.iitb.ac.in/~internal-live/api/courses/${s}_courses/`), lire, (p) => lecteurs.lireIitBombay(JSON.parse(p.corps.toString())));
    // La liste « all » est le catalogue ; seules celles de l'automne et du printemps sont les cours donnés cette année.
    const donnes = new Set(lus.filter((c) => !c.url.includes('/all_courses/')).map((c) => c.code));
    return lus.map((c) => ({ ...c, url: IITB, ...(!donnes.has(c.code) && { horsListe: true as const }) }));
  },
  'universiti-malaya-um-my': async (lire) => {
    const [recent, ancien] = [`${UM}undergraduate/Handbook/UG%20Handbook%20S2324.pdf`, `${UM}postgraduate/FSKTM%20UM%20-%20Undergraduate%20Degree%20Programme%20Handbook%202020-2021.pdf`];
    const page = await lire(recent);
    const textes = await pagesPdf(page);
    const lus = lecteurs.lireUm(textes);
    // Dans le guide 2023-2024, 35 fiches ont leur titre en image : le guide 2020-2021 donne la fiche des cours encore offerts.
    const encoreOfferts = new Set(textes.flat().join('\n').match(/\bW[A-Z]{2}\d{4}\b/g));
    const page2 = await lire(ancien);
    const reste = lecteurs.lireUm(await pagesPdf(page2)).filter((c) => encoreOfferts.has(c.code) && !lus.some((x) => x.code === c.code));
    return [...avec(lus, recent, page), ...avec(reste, ancien, page2)];
  },
  'universiti-teknologi-malaysia-utm-my': async (lire) => {
    const url = 'https://comp.utm.my/wp-content/uploads/filebase/academic_resource/Undergraduate%20handbook%202023_2024.pdf';
    const page = await lire(url);
    return avec(lecteurs.lireUtm(await pagesPdf(page)), url, page);
  },
  'chulalongkorn-university-th': async (lire) => {
    const url = 'https://ee.eng.chula.ac.th/wp-content/uploads/2023/03/BULLETIN-2022.pdf';
    const page = await lire(url);
    return avec(lecteurs.lireChula(await pagesPdf(page)), url, page);
  },
  'vinuniversity-vn': (lire) =>
    deChaquePage(['VinUni-Fall-Course-List.xlsx', 'VinUni_Spring-2026_Course-list.xlsx'].map((f) => `https://vinuni.edu.vn/wp-content/uploads/2025/04/${f}`), lire, (p) => lecteurs.lireVinuni(lireFeuille(p.corps, 'CECS'))),
};

function versCollecte(lu: Lu): CoursCollecte {
  const { url, page, description, plan, ...c } = lu;
  const source = { url, consulteLe: page.consulteLe.slice(0, 10) };
  return { ...c, source, description: description ? { texte: description, plan, langue: langueDe(description), source: { ...source, sha256: page.sha256 } } : null };
}

async function collecter(universite: Universite): Promise<void> {
  const fetcher = createPoliteFetcher({ minDelayMs: 1500 });
  const lire: Lire = async (url) => {
    const { copie, corps } = await copieDe(url, join(DOSSIER_COPIES_HOTES, universite), fetcher);
    return { corps, consulteLe: copie.consulteLe, sha256: copie.sha256 };
  };
  const cours = lecteurs.sansDoublons(await COLLECTES[universite](lire)).map(versCollecte);
  ecrireJson(join(DOSSIER_COLLECTE_HOTES, `${universite}.json`), { universite, cours });
  const n = (f: (c: CoursCollecte) => unknown): number => cours.filter(f).length;
  console.log(`${universite} : ${cours.length} cours, ${n((c) => c.description?.langue === 'en')} décrits en anglais, ${n((c) => c.heures)} avec heures, ${n((c) => c.credits)} avec crédits`);
}

const demandees = process.argv.slice(2);
const universites = UNIVERSITES_LUES.filter((u) => demandees.length === 0 || demandees.includes(u));
const resultats = await Promise.allSettled(universites.map(collecter));
resultats.forEach((r, i) => {
  if (r.status === 'rejected') console.error(`${universites[i]} : ${String(r.reason)}`);
});
if (resultats.some((r) => r.status === 'rejected')) process.exitCode = 1;
