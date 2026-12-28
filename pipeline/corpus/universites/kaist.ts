/**
 * KAIST : les listes publiques « Academic Curricula » (toutes les sessions depuis 2023) et le plan de cours que la même page
 * ouvre pour chaque section. Aucune connexion.
 */
import { z } from 'zod';
import { demandeAnglais, demandeListe, PAGE_KAIST } from '../../offre/kaist.js';
import { complet, Contenus, niveauDe, offresDe, regrouper } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours, Provenance } from '../modele.js';
import { lisible, motifsDesNoms } from '../nettoyage.js';

const PLAN = 'https://erp.kaist.ac.kr/sch/sles/SlesseCtr/findLctreAtplDetlOne.do';
/** 1 = printemps, 2 = été, 3 = automne, 4 = hiver. Des sessions déjà données : c'est là que les plans sont remplis. */
export const SESSIONS = ['2023', '2024', '2025', '2026'].flatMap((a) => [1, 2, 3, 4].map((s) => `${a}-${s}`)).concat('2027-1');
/** Un cours dont le plan le plus récent est vide : on remonte jusqu'à cinq sections. */
const ESSAIS = 5;

export const section = z.object({
  syy: z.union([z.string(), z.number()]).transform(String),
  smtDivCd: z.string(),
  subjtCd: z.string().min(1),
  subjtNo: z.string().nullish(),
  subjtSbtlCd: z.string().nullish(),
  subjtSbtlNm: z.string().nullish(),
  subjtNm: z.string().min(1),
  corseDvclsNo: z.string().nullish(),
  deprtCd: z.union([z.string(), z.number()]).transform(String),
  deprtNm: z.string().min(1),
  subjtCrseDivNm: z.string().min(1),
  subjcDivNm: z.string().nullish(),
  mtltyRcognSubjcYn: z.string().nullish(),
  englSubjtYn: z.string().nullish(),
  altntSubjtYn: z.string().nullish(),
  cdt: z.number().nullish(),
  lctreHrs: z.number().nullish(),
  experHrs: z.number().nullish(),
  chrgInstrNmLisup: z.string().nullish(),
});
export type Section = z.infer<typeof section>;
export const lireListe = (corps: string): Section[] => z.object({ dsSles205: z.array(section) }).parse(JSON.parse(corps)).dsSles205;

export const idCours = (s: Pick<Section, 'subjtCd' | 'subjtSbtlCd'>): string => (s.subjtSbtlCd ? `${s.subjtCd}(${s.subjtSbtlCd})` : s.subjtCd);
export const clePlan = (s: Section): string => `plan/${s.syy}-${s.smtDivCd}/${s.deprtCd}/${s.subjtCd}/${s.corseDvclsNo ?? ''}`;
export const lirePlan = (corps: string): Record<string, unknown> => (JSON.parse(corps) as { dsSles300?: Record<string, unknown>[] }).dsSles300?.[0] ?? {};

/** Un plan vraiment rempli : un résumé d'au moins deux phrases. */
export const planRempli = (plan: Record<string, unknown>): boolean => String(plan['lctreOutliDesc'] ?? '').trim().length >= 120;

function demandePlan(s: Section): [string, Record<string, string>] {
  const criteres = { syy: s.syy, smtDivCd: s.smtDivCd, deprtCd: s.deprtCd, subjtCd: s.subjtCd, corseDvclsNo: s.corseDvclsNo ?? '' };
  return [PLAN, { ...Object.fromEntries(Object.entries(criteres).map(([c, v]) => [`@d1#${c}`, v])), '@d#': '@d1#', '@d1#': 'dmCond', '@d1#tp': 'dm' }];
}

/** Mémoires, recherches dirigées et stages : pas de plan à attendre, un seul essai. */
const SANS_PLAN = /논문|개별연구|졸업연구|인턴십|현장실습/;

/** Les cours les plus utiles d'abord : la base est utilisable avant la fin. */
const PREMIERS = /^(CS|EE|MAS|IE|AI|DS|KSE|ME|PH|MS|BiS|CBE|AE|CE|ID|ITM|BTM)\./;

/** Les sections de chaque cours, de la plus récente à la plus ancienne ; les cours donnés en anglais d'abord. */
export function parCours(sections: readonly Section[]): Section[][] {
  const groupes = new Map<string, Section[]>();
  for (const s of sections) groupes.set(idCours(s), [...(groupes.get(idCours(s)) ?? []), s]);
  const session = (s: Section): string => `${s.syy}-${s.smtDivCd}`;
  const tri = [...groupes.values()].map((g) =>
    g.sort((a, b) => (session(a) < session(b) ? 1 : session(a) > session(b) ? -1 : Number(b.englSubjtYn === '1') - Number(a.englSubjtYn === '1'))),
  );
  const rang = (g: Section[]): number => (PREMIERS.test(g[0]!.subjtCd) ? 0 : 1);
  return tri.sort((a, b) => rang(a) - rang(b));
}

export async function telechargerKaist(): Promise<void> {
  const copies = ouvrirCopies('kaist-kr');
  const entetes = { accept: 'application/json', referer: PAGE_KAIST };
  const json = (c: string): boolean => c.startsWith('{');
  const listes: Section[] = [];
  for (const langue of ['ko', 'en'] as const) {
    // La langue tient à la session : une visite par langue.
    const visite = ouvrirVisite(copies, { accueil: PAGE_KAIST, delaiMs: 3000, entetes });
    if (langue === 'en' && !copies.lire(`liste/en/${SESSIONS.at(-1)}`)) await visite.demander(`langue/${new Date().toISOString()}`, (f) => f.post(...demandeAnglais()), () => true);
    for (const s of SESSIONS) {
      const { corps } = await visite.demander(`liste/${langue}/${s}`, (f) => f.post(...demandeListe(s)), (c) => json(c) && (langue === 'ko' || !c.includes('"학사과정"')));
      const lues = lireListe(corps.toString('utf8'));
      console.log(`KAIST ${s} (${langue}) : ${lues.length} sections`);
      if (langue === 'ko') listes.push(...lues);
    }
  }
  const visite = ouvrirVisite(copies, { accueil: PAGE_KAIST, entetes });
  const cours = parCours(listes);
  console.log(`KAIST : ${listes.length} sections, ${cours.length} cours`);
  await avancer('KAIST plans', cours, async (sections) => {
    for (const s of sections.slice(0, SANS_PLAN.test(sections[0]!.subjcDivNm ?? '') ? 1 : ESSAIS)) {
      const { corps } = await visite.demander(clePlan(s), (f) => f.post(...demandePlan(s)), json);
      if (planRempli(lirePlan(corps.toString('utf8')))) return;
    }
  });
  copies.fermer();
}

/** « 컴퓨터공학 특강&lt;최신 운영체제&gt; » → un titre propre sur une ligne. */
const titre = (t: string): string => lisible(t).replace(/\s+/g, ' ');

/** Tous les cours, avec les plans déjà reçus. */
export function lireKaist(copies: Copies): Cours[] {
  const listes = (langue: 'ko' | 'en'): { s: Section; consulteLe: string }[] =>
    copies.toutes(`liste/${langue}/`).flatMap((c) => lireListe(c.corps.toString('utf8')).map((s) => ({ s, consulteLe: c.consulteLe })));
  const anglais = new Map(listes('en').map(({ s }) => [clePlan(s) + idCours(s), s]));
  const plans = new Map(copies.toutes('plan/').map((c) => [c.cle, c]));
  const session = (s: Section): string => `${s.syy}-${s.smtDivCd}`;
  const groupes = regrouper(listes('ko'), ({ s }) => ({ code: idCours(s), titre: titre(s.subjtNm), session: session(s) }));
  return [...groupes].map(([cle, sections]) => {
    const { s, consulteLe } = sections[0]!;
    const enAnglais = sections.map((x) => anglais.get(clePlan(x.s) + idCours(x.s)));
    const en = enAnglais.find(Boolean);
    const contenus = new Contenus(motifsDesNoms(new Set([...sections.map((x) => x.s), ...enAnglais].map((x) => x?.chrgInstrNmLisup ?? ''))));
    let planEnFichier = false;
    for (const x of sections) {
      const copie = plans.get(clePlan(x.s));
      if (!copie) continue;
      const plan = lirePlan(copie.corps.toString('utf8'));
      if (plan['attflNm']) planEnFichier = true;
      contenus.nouveauPlan();
      const p: Provenance = { session: session(x.s), source: PAGE_KAIST, consulteLe: copie.consulteLe };
      contenus.texte('description', plan['lctreOutliDesc'], p);
      contenus.horaire(plan['lctreRatprDesc'], p);
      contenus.evaluationLibre(plan['gradeEvlMthdDesc'], p);
      contenus.texte('manuels', plan['tecmtInfoDesc'], p);
      contenus.texte('notes', plan['etcMattr'], p);
    }
    return complet(
      {
        universite: 'kaist-kr',
        cle,
        code: s.subjtCd,
        codeAncien: s.subjtNo ?? null,
        titreOriginal: titre(s.subjtNm),
        titreEn: en ? titre(en.subjtNm) : null,
        faculte: null,
        departement: en?.deprtNm ?? null,
        departementOriginal: s.deprtNm,
        niveau: niveauDe(sections.map((x) => x.s.subjtCrseDivNm !== '학사과정')),
        type: en?.subjcDivNm ?? null,
        credits: s.cdt ?? null,
        heuresCours: s.lctreHrs ?? null,
        heuresLabo: s.experHrs ?? null,
        offres: offresDe(sections, (x) => ({ session: session(x.s), anglais: x.s.englSubjtYn === '1' })),
        source: PAGE_KAIST,
        consulteLe,
        planEnFichier,
      },
      contenus,
    );
  });
}

/** Les professeurs de toutes les listes, en coréen et en anglais. */
export const professeursKaist = (copies: Copies): string[] => copies.toutes('liste/').flatMap((c) => lireListe(c.corps.toString('utf8')).map((s) => s.chrgInstrNmLisup ?? ''));
