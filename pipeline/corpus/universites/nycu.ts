/**
 * National Yang Ming Chiao Tung University : l'horaire public (timetable.nycu.edu.tw), département par département, et le plan
 * de chaque cours. Aucune connexion : le jeton est celui que la page du plan donne à tout visiteur.
 */
import type { FetchResult, PoliteFetcherJson } from '../../fetch/politeFetch.js';
import { complet, Contenus, niveauDe, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours } from '../modele.js';
import { motifsDesNoms, separerNoms } from '../nettoyage.js';
import { enLigne, nombre, socle } from '../page.js';

const SITE = 'https://timetable.nycu.edu.tw/';
/** « 1151 » : 1er semestre de l'année 115, l'automne 2026 ; du plus récent au plus ancien. */
export const SEMESTRES: Record<string, string> = { '1152': '2027-1', '1151': '2026-3', '1142': '2026-1', '1141': '2025-3' };
export const planUrl = (acysem: string, id: string): string => `${SITE}?r=main/crsoutline&Acy=${acysem.slice(0, 3)}&Sem=${acysem.slice(3)}&CrsNo=${id}&lang=en-us`;

export interface Section {
  acy: string;
  sem: string;
  cos_id: string;
  cos_code: string;
  cos_cname: string;
  cos_ename: string;
  cos_credit: string;
  cos_hours: string;
  teacher: string;
  cos_type_e?: string;
}

/** Les cours d'une réponse : `{ département: { dep_ename, "1": { "1151_515007": {…} }, "2": {…} } }`. */
export function sectionsDe(json: string): (Section & { departement: string; departementOriginal: string; anglais: boolean })[] {
  const lu = JSON.parse(json) as Record<string, Record<string, unknown>> | string;
  if (typeof lu !== 'object' || lu === null) return [];
  return Object.values(lu).flatMap((d) =>
    ['1', '2'].flatMap((k) => Object.values((d[k] ?? {}) as Record<string, Section>)).map((s) => ({
      ...s, departement: enLigne(String(d['dep_ename'] ?? '')), departementOriginal: enLigne(String(d['dep_cname'] ?? '')),
      anglais: (d['language'] as Record<string, Record<string, string>> | undefined)?.[`${s.acy}${s.sem}_${s.cos_id}`]?.['授課語言代碼'] === 'en-us',
    })),
  );
}

export async function telechargerNycu(): Promise<void> {
  const copies = ouvrirCopies('nycu-tw');
  const visite = ouvrirVisite(copies, { delaiMs: 900 });
  const json = (c: string): boolean => /^\s*[{["]/.test(c);
  const appel = (cle: string, action: string, champs: Record<string, string>): Promise<string> =>
    visite.demander(cle, (f) => f.post(`${SITE}?r=main/${action}`, champs), json).then((c) => c.corps.toString('utf8'));
  const cours = new Map<string, (Section & { acysem: string })[]>();
  for (const acysem of Object.keys(SEMESTRES)) {
    const communs = { flang: 'en-us', acysem, acysemend: acysem };
    const departements = new Set<string>();
    for (const { uid } of JSON.parse(await appel(`types/${acysem}`, 'get_type', communs)) as { uid: string }[]) {
      const categories = Object.keys(JSON.parse(await appel(`categories/${acysem}/${uid}`, 'get_category', { ...communs, ftype: uid })) as object);
      for (const fcategory of categories) {
        const c = { ...communs, ftype: uid, fcategory };
        const colleges = Object.keys((JSON.parse(await appel(`colleges/${acysem}/${uid}/${fcategory}`, 'get_college', c)) || {}) as object);
        for (const fcollege of colleges.length ? colleges : ['*'])
          for (const d of Object.keys((JSON.parse(await appel(`departements/${acysem}/${uid}/${fcategory}/${fcollege}`, 'get_dep', { ...c, fcollege })) || {}) as object)) departements.add(d);
      }
    }
    const [acy, sem] = [acysem.slice(0, 3), acysem.slice(3)];
    const tout = Object.fromEntries(['group', 'grade', 'class', 'option', 'crsname', 'teaname', 'cos_id', 'cos_code', 'crstime', 'crsoutline', 'costype', 'selcampus'].map((k) => [`m_${k}`, '**']));
    await avancer(`NYCU ${acysem}`, [...departements], async (d) => {
      const r = await appel(`liste/${acysem}/${d}`, 'get_cos_list', { m_acy: acy, m_sem: sem, m_acyend: acy, m_semend: sem, m_dep_uid: d, ...tout });
      for (const s of sectionsDe(r)) {
        const cle = `${s.cos_code} ${s.cos_cname}`;
        const deja = cours.get(cle) ?? [];
        if (!deja.some((x) => x.cos_id === s.cos_id && x.acysem === acysem)) cours.set(cle, [...deja, { ...s, acysem }]);
      }
    });
  }
  let jeton: string | null = null;
  const plan = async (f: PoliteFetcherJson, s: { acysem: string; cos_id: string }, partie: string): Promise<FetchResult> => {
    jeton ??= /name="_token" value="([^"]+)"/.exec((await f.get(planUrl(s.acysem, s.cos_id))).body.toString('utf8'))?.[1] ?? '';
    const r = await f.post(`${SITE}?r=main/getCrsOutline${partie}`, { acy: s.acysem.slice(0, 3), sem: s.acysem.slice(3), cos_id: s.cos_id, user: '', lang: 'en-us', _token: jeton });
    // Un jeton périmé se redemande en rouvrant la page.
    if (!json(r.body.toString('utf8'))) jeton = null;
    return r;
  };
  const rang = (s: Section[]): number => (/^(CS|EE|EC|SCMA|IIIC|IA)/.test(s[0]!.cos_code) ? 0 : 1);
  await avancer('NYCU plans', [...cours.values()].sort((a, b) => rang(a) - rang(b)), async (sections) => {
    for (const s of sections.slice(0, 3)) {
      const lire = async (partie: string): Promise<string> => (await visite.demander(`plan/${partie}/${s.acysem}/${s.cos_id}`, (f) => plan(f, s, partie), json)).corps.toString('utf8');
      const description = (JSON.parse(await lire('Description')) || {}) as { crs_outline?: string };
      await lire('Syllabuses');
      if ((description.crs_outline ?? '').length >= 40) return;
    }
  });
  copies.fermer();
}

interface PlanNycu {
  crs_prerequisite?: string;
  crs_outline?: string;
  crs_textbook?: string;
  crs_exam_score?: string;
  crs_teach_method?: string;
}
const lu = <T>(c: { corps: Buffer } | undefined, sinon: T): T => (c ? ((JSON.parse(c.corps.toString('utf8')) || sinon) as T) : sinon);

export function lireNycu(copies: Copies): Cours[] {
  // Le type de cours sous lequel l'université range un département : « Undergraduate courses », « Graduate courses »…
  const types = new Map(copies.toutes('types/').flatMap((c) => lu<{ uid: string; type: string }[]>(c, []).map((t) => [t.uid, t.type] as const)));
  const superieur = new Map<string, boolean>();
  for (const c of copies.toutes('departements/')) for (const d of Object.keys(lu<object>(c, {}))) if (['1', '2', '3'].includes(types.get(c.cle.split('/')[2]!) ?? '')) superieur.set(d, types.get(c.cle.split('/')[2]!) === '2');
  const sections = new Map<string, ReturnType<typeof sectionsDe>[number] & { acysem: string; superieur: boolean; consulteLe: string }>();
  for (const c of copies.toutes('liste/')) {
    const [, acysem, d] = c.cle.split('/') as [string, string, string];
    // Un cours listé par plusieurs départements n'est compté qu'une fois : celui qui le donne porte son code.
    for (const s of sectionsDe(c.corps.toString('utf8'))) if (s.cos_code && !sections.has(`${acysem} ${s.cos_id}`)) sections.set(`${acysem} ${s.cos_id}`, { ...s, acysem, superieur: superieur.get(d) ?? /^\D+3/.test(s.cos_code), consulteLe: c.consulteLe });
  }
  const plans = (partie: string): Map<string, ReturnType<Copies['toutes']>[number]> => new Map(copies.toutes(`plan/${partie}/`).map((c) => [c.cle.split('/').slice(2).join(' '), c]));
  const [descriptions, horaires] = [plans('Description'), plans('Syllabuses')];
  return [...regrouper([...sections.values()], (s) => ({ code: s.cos_code, titre: s.cos_cname, session: SEMESTRES[s.acysem]! }))].map(([cle, siennes]) => {
    const s = siennes[0]!;
    const contenus = new Contenus(motifsDesNoms(siennes.flatMap((x) => separerNoms((x.teacher ?? '').replace(/、/g, ',')))));
    for (const x of siennes) {
      const copie = descriptions.get(`${x.acysem} ${x.cos_id}`);
      if (!copie) continue;
      const plan = lu<PlanNycu>(copie, {});
      const p = { session: SEMESTRES[x.acysem]!, source: planUrl(x.acysem, x.cos_id), consulteLe: copie.consulteLe };
      contenus.nouveauPlan();
      contenus.texte('description', plan.crs_outline, p);
      contenus.texte('prealables', plan.crs_prerequisite, p);
      contenus.texte('manuels', plan.crs_textbook, p);
      contenus.evaluationLibre(plan.crs_exam_score, p);
      contenus.texte('methode', plan.crs_teach_method, p);
      for (const w of lu<{ week_id: string; class_data: string }[]>(horaires.get(`${x.acysem} ${x.cos_id}`), [])) contenus.semaine(Number(w.week_id), w.class_data, p);
    }
    return complet(
      socle({
        universite: 'nycu-tw', cle, code: s.cos_code, codeAncien: null, titreOriginal: enLigne(s.cos_cname) || null, titreEn: siennes.map((x) => enLigne(x.cos_ename ?? '')).find(Boolean) ?? null, departement: s.departement || null,
        departementOriginal: s.departementOriginal || null, niveau: niveauDe(siennes.map((x) => x.superieur)), type: s.cos_type_e || null, credits: nombre(s.cos_credit), heuresCours: nombre(s.cos_hours),
        offres: offresDe(siennes, (x) => ({ session: SEMESTRES[x.acysem]!, anglais: x.anglais })), source: planUrl(s.acysem, s.cos_id), consulteLe: s.consulteLe,
      }),
      contenus,
    );
  });
}
export const professeursNycu = (copies: Copies): string[] => copies.toutes('liste/').flatMap((c) => sectionsDe(c.corps.toString('utf8')).flatMap((s) => separerNoms((s.teacher ?? '').replace(/、/g, ','))));
