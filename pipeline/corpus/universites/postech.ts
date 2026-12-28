/**
 * POSTECH : la liste publique des cours (plms.postech.ac.kr) de 2024 à 2027 et le plan de cours (강의계획서) que chaque ligne
 * ouvre. Aucune connexion.
 */
import * as cheerio from 'cheerio';
import { net } from '../../offre/lecteur.js';
import { lireOffre } from '../../offre/modele.js';
import { complet, Contenus, niveauDe, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copie, type Copies, ouvrirCopies, ouvrirVisite, type Visite } from '../copies.js';
import type { Cours, Provenance } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';

const SITE = 'https://plms.postech.ac.kr/local/ubion/course';
export const planUrl = (id: string): string => `${SITE}/syllabusV.php?id=${id}`;
/** 10 = 1er semestre, 11 = été, 20 = 2e semestre, 21 = hiver ; du plus récent au plus ancien. */
const TRIMESTRES: Record<string, string> = { '10': '1', '11': '2', '20': '3', '21': '4' };
export const SEMESTRES = ['2027/10', ...['2026', '2025', '2024'].flatMap((a) => ['21', '20', '11', '10'].map((s) => `${a}/${s}`))];
export const sessionDe = (semestre: string): string => `${semestre.slice(0, 4)}-${TRIMESTRES[semestre.slice(5)]}`;
const ESSAIS = 4;

export interface Ligne {
  id: string;
  code: string;
  groupe: string;
  titre: string;
  type: string;
  langue: string;
  charge: string;
  recommandeEchange: boolean;
}

/** Les lignes d'une page de la liste. La dernière colonne (professeur) n'est pas lue. */
export function lireListe(html: string): { lignes: Ligne[]; pages: number } {
  const $ = cheerio.load(html);
  const lignes = $('table.table-coursemos tbody tr')
    .toArray()
    .flatMap((tr) => {
      const c = $(tr).children('td');
      const id = /[?&]id=(\d+)/.exec($(tr).find('a[href*="lists_view.php"]').attr('href') ?? '')?.[1];
      if (c.length < 10 || !id) return [];
      const t = (i: number): string => net(c.eq(i).text());
      return [{ id, code: t(0), groupe: t(1), titre: t(2), type: t(3), langue: t(4), charge: t(7), recommandeEchange: t(9) !== '' }];
    });
  return { lignes, pages: Math.max(1, ...[...html.matchAll(/data-pagenum="(\d+)"/g)].map((m) => Number(m[1]))) };
}

/** Les rubriques d'un plan, par numéro : « 3. 강의목표 » → 3. Le français des rubriques est donné à la lecture. */
export function rubriques(html: string): Map<number, string> {
  const $ = cheerio.load(html);
  $('br').replaceWith('\n');
  return new Map(
    $('.form-syllabus .box')
      .toArray()
      .flatMap((b) => {
        const n = /^(\d+)\./.exec($(b).find('h4').first().text().trim())?.[1];
        return n ? [[Number(n), $(b).find('.textarea').text().trim()] as const] : [];
      }),
  );
}
export function planRempli(html: string): boolean {
  const r = rubriques(html);
  return (r.get(3) ?? '').length >= 60 && (r.get(8) ?? '').length >= 80;
}

async function toutesLesPages(visite: Visite, langue: 'ko' | 'en', semestre: string, cycle: 'U' | 'G' | ''): Promise<Ligne[]> {
  const [annee, s] = semestre.split('/') as [string, string];
  const lignes: Ligne[] = [];
  const entete = langue === 'ko' ? '<th>학수번호' : '<th>Course';
  for (let p = 1, pages = 1; p <= pages; p++) {
    const url = `${SITE}/lists.php?year=${annee}&semester=${s}&dept=&groupcode=${cycle}&lang=all&page=${p}`;
    const copie: Copie = await visite.demander(`liste/${langue}/${semestre}/${cycle}/${p}`, (f) => f.get(url), (c) => c.includes(entete));
    const lu = lireListe(copie.corps.toString('utf8'));
    pages = Math.max(pages, lu.pages);
    lignes.push(...lu.lignes);
  }
  return lignes;
}

const PREMIERS = /^(CSED|EECE|MATH|AIGS|ITCE|IMEN|MECH|PHYS|CHEM|GEDU)/;

export async function telechargerPostech(): Promise<void> {
  const copies = ouvrirCopies('postech-kr');
  const parCode = new Map<string, Ligne[]>();
  const coreen = ouvrirVisite(copies, { accueil: `${SITE}/lists.php?lang=ko` });
  for (const semestre of SEMESTRES)
    for (const cycle of ['U', 'G'] as const) {
      const lignes = await toutesLesPages(coreen, 'ko', semestre, cycle);
      console.log(`POSTECH ${semestre} ${cycle} : ${lignes.length} groupes`);
      // Un sujet à la carte (même code, autre titre) est un cours à part.
      for (const l of lignes) parCode.set(`${l.code} ${l.titre}`, [...(parCode.get(`${l.code} ${l.titre}`) ?? []), l]);
    }
  const rang = (g: Ligne[]): number => (PREMIERS.test(g[0]!.code) ? 0 : 1);
  const cours = [...parCode.values()].sort((a, b) => rang(a) - rang(b));
  await avancer('POSTECH plans', cours, async (lignes) => {
    for (const l of lignes.slice(0, ESSAIS)) {
      const { corps } = await coreen.demander(`plan/${l.id}`, (f) => f.get(planUrl(l.id)), (c) => c.includes('form-syllabus') && /수업정보|Course Information/.test(c));
      if (planRempli(corps.toString('utf8'))) return;
    }
  });
  const anglais = ouvrirVisite(copies, { accueil: `${SITE}/lists.php?lang=en` });
  for (const semestre of SEMESTRES) console.log(`POSTECH ${semestre} (en) : ${(await toutesLesPages(anglais, 'en', semestre, '')).length} groupes`);
  copies.fermer();
}

/** Les professeurs d'un plan, sans lire toute la page : dix fois plus vite que `lirePlan`. */
export const professeursPostech = (html: string): string[] =>
  [...html.matchAll(/<th[^>]*>\s*(?:이름|Name)\s*<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => net(m[1]!.replace(/<[^>]+>/g, ' ')));

/** Un plan : ses rubriques en texte, ses tableaux, et le nom du professeur (qui ne sert qu'à le retirer des textes). */
export function lirePlan(html: string): {
  professeurs: string[];
  prealables: string;
  textes: Map<number, string>;
  poids: { element: string; poids: string }[];
  remarque: string;
  livres: { titre: string; auteur: string; editeur: string; annee: string; isbn: string }[];
} {
  const $ = cheerio.load(html);
  $('br').replaceWith('\n');
  $('.form-syllabus p, .form-syllabus li').append('\n');
  const boites = new Map(
    $('.form-syllabus .box')
      .toArray()
      .map((b) => [Number(/^(\d+)\./.exec($(b).find('h4').first().text().trim())?.[1] ?? 0), $(b)] as const),
  );
  // Quelques cours imposent l'anglais à leur page, même demandée en coréen.
  const cellule = (n: number, ...titres: string[]): string =>
    (boites.get(n)?.find('th').toArray() ?? []).filter((th) => titres.includes(net($(th).text()))).map((th) => net($(th).next('td').text())).join(', ');
  const tableau = boites.get(5)?.find('table').first();
  const entetes = tableau?.find('thead th').toArray().map((th) => net($(th).text())) ?? [];
  const poids = tableau?.find('tbody tr').first().children('td').toArray().map((td) => net($(td).text())) ?? [];
  return {
    professeurs: [cellule(2, '이름', 'Name')],
    prealables: cellule(1, '선수과목', 'prerequisites'),
    textes: rubriques(html),
    poids: entetes.flatMap((element, i) => (element !== '계' && element !== 'Total' && poids[i] ? [{ element, poids: poids[i] }] : [])),
    remarque: boites.get(5)?.find('.textarea').text() ?? '',
    livres: (boites.get(6)?.find('tbody tr').toArray() ?? []).map((tr) => {
      const [titre = '', auteur = '', editeur = '', annee = '', isbn = ''] = $(tr).children('td').toArray().map((td) => net($(td).text()));
      return { titre, auteur, editeur, annee, isbn };
    }),
  };
}

/** Le département d'un préfixe de code (CSED → Computer Science and Engineering), tel que l'offre publiée le donne. */
function departements(): Map<string, string> {
  const comptes = new Map<string, Map<string, number>>();
  for (const c of lireOffre('postech-kr')?.cours ?? []) {
    const p = /^[A-Z]+/.exec(c.id)?.[0];
    if (!p || !c.departement) continue;
    const m = comptes.get(p) ?? new Map<string, number>();
    comptes.set(p, m.set(c.departement, (m.get(c.departement) ?? 0) + 1));
  }
  return new Map([...comptes].map(([p, m]) => [p, [...m].sort((a, b) => b[1] - a[1])[0]![0]]));
}

/** Tous les cours, avec les plans déjà reçus. */
export function lirePostech(copies: Copies): Cours[] {
  type Vue = Ligne & { session: string; superieur: boolean; consulteLe: string };
  const lignes = (langue: 'ko' | 'en'): Vue[] =>
    copies.toutes(`liste/${langue}/`).flatMap((c) => {
      const [, , annee, semestre, cycle] = c.cle.split('/') as [string, string, string, string, string];
      return lireListe(c.corps.toString('utf8')).lignes.map((l) => ({ ...l, session: sessionDe(`${annee}/${semestre}`), superieur: cycle === 'G', consulteLe: c.consulteLe }));
    });
  const anglais = new Map(lignes('en').map((l) => [l.id, l]));
  const plans = new Map(copies.toutes('plan/').map((c) => [c.cle, c]));
  const noms = departements();
  return [...regrouper(lignes('ko'), (l) => l)].map(([cle, sections]) => {
    const l = sections[0]!;
    const en = sections.map((s) => anglais.get(s.id)).find((x) => x && !/[가-힣]/.test(x.titre));
    const type = sections.map((s) => anglais.get(s.id)?.type).find(Boolean) ?? null;
    const lus = sections.flatMap((s) => {
      const copie = plans.get(`plan/${s.id}`);
      return copie ? [{ s, copie, plan: lirePlan(copie.corps.toString('utf8')) }] : [];
    });
    const contenus = new Contenus(motifsDesNoms(new Set(lus.flatMap((x) => x.plan.professeurs))));
    for (const { s, copie, plan } of lus) {
      contenus.nouveauPlan();
      const p: Provenance = { session: s.session, source: planUrl(s.id), consulteLe: copie.consulteLe };
      contenus.texte('objectifs', plan.textes.get(3), p);
      contenus.texte('prealables', [plan.prealables, plan.textes.get(4)].filter(Boolean).join('\n'), p);
      for (const e of plan.poids) contenus.evaluation(e.element, e.poids, p);
      if (plan.poids.length) contenus.texte('evaluation', plan.remarque, p);
      else contenus.evaluationLibre(plan.remarque, p);
      for (const m of plan.livres) contenus.manuel('principal', m, p);
      contenus.texte('manuels', plan.textes.get(7), p);
      contenus.horaire(plan.textes.get(8), p);
      contenus.texte('methode', plan.textes.get(9), p);
      contenus.texte('notes', plan.textes.get(10), p);
    }
    const charge = /^([\d.]+)-([\d.]+)-([\d.]+)$/.exec(l.charge)?.slice(1).map(Number);
    return complet(
      {
        universite: 'postech-kr',
        cle,
        code: l.code,
        codeAncien: null,
        titreOriginal: l.titre,
        titreEn: en?.titre ?? null,
        faculte: null,
        departement: noms.get(/^[A-Z]+/.exec(l.code)?.[0] ?? '') ?? null,
        departementOriginal: null,
        niveau: niveauDe(sections.map((s) => s.superieur)),
        type,
        credits: charge?.[2] ?? null,
        heuresCours: charge?.[0] ?? null,
        heuresLabo: charge?.[1] ?? null,
        offres: offresDe(sections, (s) => ({ session: s.session, anglais: s.langue === 'EN' })),
        source: `${SITE}/lists.php`,
        consulteLe: l.consulteLe,
        planEnFichier: false,
      },
      contenus,
    );
  });
}
