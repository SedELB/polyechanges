import * as cheerio from 'cheerio';
import type { CoursLu } from './modele.js';

export const UNIVERSITE = 'kaist-kr';

export interface PageKaist {
  url: string;
  corps: Buffer;
  consulteLe: string;
  sha256: string;
}

const net = (t: string) => t.replace(/\s+/g, ' ').trim();
const ouNul = (t: string | undefined) => (t ? t : null);
/** Comparaison de titres : « AI ConvergenceCapston » et « AI Convergence Capston » sont le même cours. */
const cle = (t: string) => t.toLowerCase().replace(/\s+/g, '');

/** Types de cours du département d'informatique (« 과목분류 »). */
const TYPES_KO: Readonly<Record<string, string>> = {
  기초필수: 'Base obligatoire',
  기초선택: 'Base au choix',
  전공필수: 'Spécialité obligatoire',
  전공선택: 'Spécialité au choix',
  공통필수: 'Tronc commun obligatoire',
  필수선택: 'Obligatoire à choix',
  일반선택: 'Choix libre',
  연구: 'Recherche',
};
const TYPES_EN: Readonly<Record<string, string>> = { Required: 'Obligatoire', Elective: 'Au choix', Research: 'Recherche' };

function typeDe(original: string, table: Readonly<Record<string, string>>, ou: string): CoursLu['type'] {
  // « – » : rien de publié. EE960 affiche « 79 », qui n'est pas un type : traité de la même façon.
  if (!original || original === '–' || /^\d+$/.test(original)) return null;
  const fr = table[original];
  if (!fr) throw new Error(`Type de cours inconnu « ${original} » (${ou})`);
  return { original, fr };
}

/** « 봄 & 가을학기 » : les deux sessions. « 봄 or 가을학기 » : l'une ou l'autre. */
export function sessionsDe(t: string): CoursLu['sessions'] {
  const printemps = t.includes('봄');
  const automne = t.includes('가을');
  if (printemps && automne) return { liste: ['printemps', 'automne'], texte: /or/i.test(t) ? 'Printemps ou automne' : 'Printemps et automne' };
  if (printemps) return { liste: ['printemps'], texte: 'Printemps' };
  if (automne) return { liste: ['automne'], texte: 'Automne' };
  return null;
}

/** « 강:실:학 » : heures de cours, heures de laboratoire, crédits. « :: » : rien de publié. */
export function chargeDe(t: string): Pick<CoursLu, 'heures' | 'credits'> {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)/.exec(t.replace(/\s/g, ''));
  if (!m) return { heures: null, credits: null };
  return { heures: { cours: Number(m[1]), laboratoire: Number(m[2]) }, credits: Number(m[3]) || null };
}

function lireInformatique(page: PageKaist): CoursLu[] {
  const $ = cheerio.load(page.corps.toString('utf8'));
  return $('tr.inTable')
    .map((_, tr) => {
      const champs = new Map<string, string>();
      $(tr)
        .find('table')
        .first()
        .find('tr')
        .each((__, ligne) => {
          const td = $(ligne).children('td');
          for (let i = 0; i + 1 < td.length; i += 2) champs.set(net($(td[i]).text()).replace(/\s/g, ''), net($(td[i + 1]).text()));
        });
      const lire = (nom: string) => champs.get(nom) ?? '';
      const code = lire('과목코드');
      const niveau = { 학부과정: 'premier-cycle', 대학원과정: 'cycles-superieurs' }[lire('과정')] as CoursLu['niveau'] | undefined;
      if (!code || !lire('과목명') || !niveau) throw new Error(`Cours illisible dans ${page.url} : ${code || lire('과목명')}`);
      const cours: CoursLu = {
        _id: `${UNIVERSITE}:${code}`,
        universite: UNIVERSITE,
        departement: 'informatique',
        code,
        niveau,
        titre: lire('과목명'),
        description: ouNul(lire('과목설명')),
        ...chargeDe(lire('강:실:학(숙)')),
        type: typeDe(lire('과목분류'), TYPES_KO, code),
        sessions: sessionsDe(lire('개설학기')),
        domainesPublies: [],
        prealables: lire('선수과목') ? [{ code: null, titre: lire('선수과목') }] : [],
        recommandes: [],
        source: { url: page.url, consulteLe: page.consulteLe, sha256: page.sha256 },
      };
      return cours;
    })
    .get();
}

function lireElectrique(page: PageKaist): CoursLu[] {
  const $ = cheerio.load(page.corps.toString('utf8'));
  return $('article.ecs-post-loop')
    .map((_, article) => {
      const a = $(article);
      const titre = net(a.find('h2.elementor-heading-title a').first().text());
      const blocs = a.find('.elementor-widget').toArray();
      const textes = blocs.map((b) => net($(b).text()));
      // Un seul cours garde l'ancienne forme du code (« EE960 »).
      const code = textes.find((t) => /^[A-Z]{2,}\.?\d+(?:\(\w+\))?$/.test(t));
      if (!code || !titre) throw new Error(`Cours illisible dans ${page.url} : ${code ?? titre}`);
      const [domaines = '', type = '', credits = ''] = a.find('.curr-list-category').map((__, e) => net($(e).text())).get();
      /** Le bloc qui suit un titre (« Recommend », « Prerequisite ») n'existe que s'il y a des cours à lister. */
      const liste = (nom: string) => {
        const i = textes.indexOf(nom);
        const bloc = i < 0 ? undefined : blocs[i + 1];
        if (!bloc) return [];
        return $(bloc)
          .find('.dce-acf-relationship-natural a')
          .map((__, lien) => {
            const t = net($(lien).text());
            const m = /^(.*\S)\s*\(([A-Z]{2,}\.?\d+(?:\(\w+\))?)\)$/.exec(t);
            return m ? { code: m[2]!, titre: m[1]! } : { code: null, titre: t };
          })
          .get();
      };
      const cours: CoursLu = {
        _id: `${UNIVERSITE}:${code}`,
        universite: UNIVERSITE,
        departement: 'genie-electrique',
        code,
        niveau: page.url.includes('/graduate-curr-list') ? 'cycles-superieurs' : 'premier-cycle',
        titre,
        description: ouNul(net(a.find('.under-curr-list-video').first().text())),
        heures: null,
        credits: Number(/^(\d+(?:\.\d+)?)\s*credits?$/i.exec(credits)?.[1]) || null,
        type: typeDe(type, TYPES_EN, code),
        sessions: null,
        domainesPublies: domaines === '–' ? [] : domaines.split('∣').map(net).filter(Boolean),
        prealables: liste('Prerequisite'),
        recommandes: liste('Recommend'),
        source: { url: page.url, consulteLe: page.consulteLe, sha256: page.sha256 },
      };
      return cours;
    })
    .get();
}

const identifiant = (t: string) =>
  (/〈\s*(.+?)\s*〉/.exec(t)?.[1] ?? t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Tous les cours des pages, recherche et séminaires compris. Un cours répété n'est gardé qu'une fois. Deux cours
 * différents sous le même code (EE.89907) sont gardés tous les deux : le deuxième a son sujet dans son `_id`.
 */
export function lireKaist(pages: PageKaist[]): CoursLu[] {
  const parId = new Map<string, CoursLu>();
  for (const page of pages) {
    const lus = new URL(page.url).hostname === 'cs.kaist.ac.kr' ? lireInformatique(page) : lireElectrique(page);
    if (lus.length === 0) throw new Error(`Aucun cours lu dans ${page.url} : la page a changé de forme`);
    for (const cours of lus) {
      const deja = parId.get(cours._id);
      if (deja && cle(deja.titre) !== cle(cours.titre)) cours._id = `${cours._id}:${identifiant(cours.titre)}`;
      const meme = parId.get(cours._id);
      if (!meme || (cours.description?.length ?? 0) > (meme.description?.length ?? 0)) parId.set(cours._id, cours);
    }
  }
  return [...parId.values()].sort((a, b) => (a._id < b._id ? -1 : 1));
}
