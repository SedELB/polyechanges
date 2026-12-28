/** Institute of Science Tokyo : tous les plans 2026 des filières scientifiques et techniques, en anglais et en japonais. */
import { complet, Contenus } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import { pagesDe } from '../guides.js';
import type { Cours, Nature } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';

const SITE = 'https://syllabus.s.isct.ac.jp';
export const ANNEE = '2026';

export interface Ligne {
  code: string;
  chemin: string;
  titre: string;
  unite: string;
  trimestre: string;
}
/** Les lignes d'une liste ; la colonne du professeur n'est pas lue. */
export const lignesDe = (html: string): Ligne[] =>
  [...html.matchAll(/<tr>\s*<td>([^<]*)<\/td>\s*<td>\s*<a href="[^"]*?(\/courses\/\d{4}\/[^"?]+)[^"]*">([\s\S]*?)<\/a>\s*<\/td>\s*<td>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>/g)].map((m) => ({
    code: m[1]!.trim(), chemin: m[2]!, titre: m[3]!.replace(/\s+/g, ' ').trim(), unite: m[4]!.replace(/<[^>]+>|\s+/g, ' ').trim(), trimestre: m[5]!.replace(/<[^>]+>|\s+/g, ' ').trim(),
  }));

/** Les cours de cycles supérieurs ouverts aux étudiants de bac en échange, « donnés en anglais en principe » : une liste par session. */
export const PAGE_ECHANGE = 'https://www.titech.ac.jp/english/international-student-exchange/prospective-students/non-degree/course-information';
export const LISTES_ECHANGE: Readonly<Record<string, string>> = {
  '2026-1': 'https://www.titech.ac.jp/english/international-student-exchange/pdf/course-list2026s.pdf',
  '2026-3': 'https://www.titech.ac.jp/english/international-student-exchange/pdf/course-list2026f.pdf',
};
/** Seuls les codes sont pris : la liste nomme aussi les professeurs. */
export const codesEchange = async (pdf: Buffer): Promise<Set<string>> => new Set((await pagesDe(pdf)).flat().flatMap((l) => l.match(/\b[A-Z]{3}\.[A-Z]\d{3}\b/g) ?? []));

export async function telechargerScienceTokyo(): Promise<void> {
  const copies = ouvrirCopies('sciencetokyo-jp');
  const visite = ouvrirVisite(copies, { delaiMs: 1000 });
  const page = async (cle: string, chemin: string, langue: 'en' | 'ja', attendu: string): Promise<string> =>
    (await visite.demander(`${cle}/${langue}${chemin}`, (f) => f.get(`${SITE}${chemin}?hl=${langue}`), (c) => c.includes(attendu))).corps.toString('utf8');
  const accueil = await page('accueil', '/', 'en', '/courses/');
  const listes = [...new Set([...accueil.matchAll(new RegExp(`(/courses/${ANNEE}/\\d+/[\\d-]+)["?]`, 'g'))].map((m) => m[1]!))];
  const cours = new Map<string, string>();
  await avancer('Science Tokyo listes', listes, async (chemin) => {
    for (const l of lignesDe(await page('liste', chemin, 'en', '</html>'))) if (!cours.has(`${l.code} ${l.titre}`)) cours.set(`${l.code} ${l.titre}`, l.chemin);
  });
  const ouverts = new Set<string>();
  for (const [session, url] of Object.entries(LISTES_ECHANGE)) for (const code of await codesEchange((await visite.demander(`echange/${session}`, (f) => f.get(url), (c) => c.startsWith('%PDF'))).corps)) ouverts.add(code);
  const rang = ([cle]: [string, string]): number => (ouverts.has(cle.split(' ')[0]!) ? 0 : /^(CSC|MCS|ART|EEE|ICT|CIT|MTH)/.test(cle) ? 1 : 2);
  const tries = [...cours].sort((a, b) => rang(a) - rang(b)).map(([, chemin]) => chemin);
  for (const langue of ['en', 'ja'] as const) await avancer(`Science Tokyo plans (${langue})`, tries, async (c) => void (await page('plan', c, langue, 'c-h1')));
  copies.fermer();
}

/** Une page de plan : l'en-tête (« Course Code », « Language »…) et les rubriques, dans l'ordre publié. */
export function lirePlanTokyo(html: string): { titre: string; entete: Record<string, string>; rubriques: Record<string, string>; seances: [number, string][] } {
  const utile = html.slice(html.indexOf('c-h1"'), html.indexOf('<aside', html.indexOf('c-h1"')) > 0 ? html.indexOf('<aside', html.indexOf('c-h1"')) : undefined);
  const entete = Object.fromEntries([...utile.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => [enLigne(m[1]!.replace(/<br\s*\/?>/g, ' ')), enLigne(m[2]!.replace(/<\/span>/g, ' '))]));
  const blocs = utile.split(/<h3 class="c-h3">/).slice(1).map((b) => [enLigne(b.split('</h3>')[0]!), b.split('</h3>').slice(1).join('</h3>')] as const);
  const horaire = blocs.find(([n]) => /Course schedule|授業計画/.test(n))?.[1] ?? '';
  const seances = [...horaire.matchAll(/<td[^>]*>\s*(?:Class|第)\s*(\d+)[^<]*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m): [number, string] => {
    // « Details will be provided during each class session » : l'objectif n'est pas encore écrit.
    const objectif = enTexte(m[3]!);
    return [Number(m[1]), [enTexte(m[2]!), /details will be provided|各授業時に指示|各回で指示|to be announced/i.test(objectif) ? '' : objectif].filter(Boolean).join('\n')];
  });
  return { titre: enLigne(/^c-h1"[^>]*>([\s\S]*?)<\/h1>/.exec(utile)?.[1] ?? ''), entete, rubriques: Object.fromEntries(blocs.map(([n, h]) => [n, enTexte(h)])), seances };
}
const NATURES: [RegExp, Nature][] = [
  [/Course overview|講義の概要|授業の目的/, 'description'],
  [/Course description and aims|Student learning outcomes|到達目標/, 'objectifs'],
  [/Keywords|キーワード/, 'competences'],
  [/Class flow|授業の進め方/, 'methode'],
  [/Textbook|Reference books|教科書|参考書/, 'manuels'],
  [/Evaluation methods|成績評価/, 'evaluation'],
  [/^Prerequisites|履修の条件/, 'prealables'],
  [/^Related courses|関連する科目/, 'notes'],
];
/** « 1Q », « 3-4Q », « 1-2Q » : les quarts 1 et 2 vont d'avril à août, 3 et 4 d'octobre à février. */
const sessionDe = (q: string): string | null => (/^[12]/.test(q) ? `${ANNEE}-1` : /^[34]/.test(q) ? `${ANNEE}-3` : null);

export function lireScienceTokyo(copies: Copies): Cours[] {
  const japonais = new Map(copies.toutes('plan/ja').map((c) => [c.cle.slice(7), c]));
  const cours = new Map<string, Cours>();
  for (const { cle, corps, url, consulteLe } of copies.toutes('plan/en')) {
    const plan = lirePlanTokyo(corps.toString('utf8'));
    const code = plan.entete['Course Code'] ?? '';
    if (!code || !plan.titre) continue;
    const ja = japonais.get(cle.slice(7));
    const planJa = ja ? lirePlanTokyo(ja.corps.toString('utf8')) : null;
    const unite = plan.entete['Academic unit or major'] ?? '';
    const session = sessionDe(plan.entete['Offered quarter'] ?? '');
    const noms = [plan, planJa].flatMap((x) => Object.entries(x?.entete ?? {}).filter(([k]) => /Instructor|担当教員/.test(k)).flatMap(([, v]) => v.split('/')));
    const contenus = new Contenus(motifsDesNoms(noms), 'ja');
    for (const [x, copie] of [[plan, { url, consulteLe }], [planJa, ja]] as const) {
      if (!x || !copie) continue;
      const p = { session, source: copie.url, consulteLe: copie.consulteLe };
      contenus.nouveauPlan();
      for (const [nom, texte] of Object.entries(x.rubriques)) {
        const nature = NATURES.find(([r]) => r.test(nom))?.[1];
        if (!nature) continue;
        if (nature === 'evaluation') contenus.evaluationLibre(texte, p);
        else contenus.texte(nature, nature === 'notes' ? `${nom}: ${texte}` : texte, p);
      }
      for (const [n, texte] of x.seances) contenus.semaine(n, texte, p);
    }
    // Le premier chiffre du numéro donne l'année : 100 à 300 au bac, 400 et plus aux cycles supérieurs.
    const annee = Number(/(\d)\d\d$/.exec(code)?.[1] ?? 0);
    const credits = (plan.entete['Number of credits'] ?? '').split(' ').map(Number);
    const cleCours = cours.has(code) ? `${code} [${plan.titre}]` : code;
    if (cours.has(cleCours)) continue;
    cours.set(cleCours, complet(
      socle({
        universite: 'sciencetokyo-jp', cle: cleCours, code, titreOriginal: planJa?.titre || null, titreEn: plan.titre, departement: unite || null,
        departementOriginal: Object.entries(planJa?.entete ?? {}).find(([k]) => /開講元/.test(k))?.[1] ?? null, niveau: annee >= 4 || (!annee && /^Graduate/.test(unite)) ? 'cycles-superieurs' : 'premier-cycle',
        credits: credits.every(Number.isFinite) ? credits.reduce((s, n) => s + n, 0) : nombre(plan.entete['Number of credits']),
        offres: session ? [{ session, sections: 1, sectionsEnAnglais: /^English/i.test(plan.entete['Language'] ?? '') ? 1 : 0 }] : [], source: url, consulteLe,
      }),
      contenus,
    ));
  }
  return [...cours.values()];
}
export const professeursScienceTokyo = (copies: Copies): string[] =>
  copies.toutes('plan/').flatMap((c) => [...c.corps.toString('utf8').matchAll(/<dt>(?:Instructor\(s\)|担当教員[^<]*)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].flatMap((m) => enLigne(m[1]!).split('/').map((n) => n.trim()).filter(Boolean)));
