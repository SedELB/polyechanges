/**
 * Korea University : la liste vient de la recherche publique du site d'inscription (sugang.korea.ac.kr), relevée dans le
 * navigateur parce qu'elle passe par la file du site ; le plan de chaque cours vient du lien public que cette page ouvre
 * (ams.korea.ac.kr). Aucune connexion. Un plan que la page dit « non enregistré » n'est pas lu.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { complet, Contenus, niveauDe, offresDe, parCle, regrouper } from '../assembler.js';
import { avancer, type Copies, DOSSIER_COPIES, ouvrirCopies, ouvrirVisite, ReponseRefusee, type Visite } from '../copies.js';
import type { Cours, Provenance } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';

const SITE = 'https://ams.korea.ac.kr';
const PAGE = `${SITE}/com/lgin/SsoCtr/initExtPageWork.do?link=lctreSylla`;
const service = (nom: string): string => `${SITE}/sch/sles/SleslcCtr/${nom}.do`;
/** Les cours de 1re année que seul le classeur officiel nomme (`cli/korea-classeur.ts`). */
export const CLASSEUR = 'korea-classeur.json';
/** Les listes relevées dans le navigateur (le bac, puis les cycles supérieurs) et le complément du classeur. */
export const LISTES = ['korea-bac.json', CLASSEUR, 'korea-cycles-superieurs.json'] as const;

export interface Section {
  annee: string;
  /** 1R = printemps, 1S = été, 2R = automne, 2W = hiver. */
  trimestre: string;
  cycle: string;
  departement: string;
  code: string;
  section: string;
  nomDepartement: string;
  titre: string;
  credits: string;
  heures: string;
  type: string;
  anglais: boolean;
  echange: boolean;
  campus: string;
  /** L'école de cycles supérieurs ; vide au bac. */
  ecole: string;
}

/** Le lien public du plan, tel que le site d'inscription le fabrique. */
export function planUrl(s: Section, langue = 'en'): string {
  const params = { syy: s.annee, smtDivcd: s.trimestre, faclyGschDeptCd: s.cycle, estblDeprtCd: s.departement, sbjtnb: s.code, dvcno: s.section };
  return `${PAGE}&locale=${langue}&params=${encodeURIComponent(Buffer.from(JSON.stringify(params)).toString('base64'))}&swit_call_browser=Y`;
}
const TRIMESTRES: Record<string, string> = { '1R': '1', '1S': '2', '2R': '3', '2W': '4' };
export const sessionDe = (s: Pick<Section, 'annee' | 'trimestre'>): string => `${s.annee}-${TRIMESTRES[s.trimestre]}`;
export const cle = (s: Section): string => `${sessionDe(s)}/${s.departement}/${s.code}/${s.section}`;

export function lireSections(chemins: readonly string[] = LISTES.map((f) => join(DOSSIER_COPIES, f))): Section[] {
  const presents = chemins.filter((c) => existsSync(c));
  if (!presents.length) throw new Error(`${chemins[0]} : relève d'abord la liste dans le navigateur (voir pipeline/corpus/README.md)`);
  return presents.flatMap((chemin) =>
    Object.entries(JSON.parse(readFileSync(chemin, 'utf8')) as Record<string, (string | number | null)[]>).map(([k, v]) => {
      const [annee, trimestre, cycle, departement, code, section] = k.split('|') as [string, string, string, string, string, string];
      const [nomDepartement = '', titre = '', credits = '', heures = '', type = '', eng = '', echange = '', campus = '', ecole = ''] = v.map((x) => String(x ?? ''));
      return { annee, trimestre, cycle, departement, code, section, nomDepartement, titre, credits, heures, type, anglais: eng === '1' || eng === 'Y', echange: echange === '1', campus, ecole };
    }),
  );
}

function criteres(s: Section): Record<string, string> {
  const c = { syy: s.annee, smtDivcd: s.trimestre, faclyGschDeptCd: s.cycle, estblDeprtCd: s.departement, sbjtnb: s.code, dvcno: s.section };
  return { ...Object.fromEntries(Object.entries(c).map(([k, v]) => [`@d1#${k}`, v])), '@d#': '@d1#', '@d1#': 'dmCond', '@d1#tp': 'dm' };
}
const objet = (corps: Buffer): Record<string, Record<string, unknown>[]> => JSON.parse(corps.toString('utf8')) as Record<string, Record<string, unknown>[]>;

export interface Semaine {
  lessnWkOdr?: number;
  lctreCtnt?: string | null;
}
export const semainesRemplies = (plan: Record<string, Record<string, unknown>[]>): number =>
  (plan['dsSles366'] ?? []).filter((w) => String(w['lctreCtnt'] ?? '').trim().length > 3).length;

/** Informatique et électrique d'abord, puis le reste du génie et des sciences : la base est utilisable avant la fin. */
const ORDRE = [/^(COSE|DATA|ARTI|AAI|AAA|CYDF|SMRT|KECE|ECE|CSE|DFE|DFC)/, /^(MATH|STAT|STA|MAT|IMEN|IME|MECH|MEC|PHYS|PHY|CHEM|CHM|EGRN|ACEE|ACE|AMSE|AMS|CBEN|CBE|SEMI|MOBI|LIBS|LIST)/];
/** Mémoires et recherches dirigées : pas de plan à attendre, un seul essai. */
const SANS_PLAN = /GUIDANCE OF RESEARCH|DISSERTATION|THESIS|INDEPENDENT STUDY|INTERNSHIP/i;
const ESSAIS = 3;

export function parCours(sections: readonly Section[]): Section[][] {
  // Un sujet à la carte : le même code avec un autre titre est un cours à part.
  const groupes = parCle(sections, (s) => `${s.code} ${s.titre.replace(/\s*\(English\)$/i, '')}`);
  const rang = (g: Section[]): number => (ORDRE.findIndex((m) => m.test(g[0]!.code)) + ORDRE.length + 1) % (ORDRE.length + 1);
  return [...groupes.values()]
    .map((g) => g.sort((a, b) => (sessionDe(a) < sessionDe(b) ? 1 : sessionDe(a) > sessionDe(b) ? -1 : Number(b.anglais) - Number(a.anglais))))
    .sort((a, b) => rang(a) - rang(b));
}

export async function telechargerKorea(limite = Infinity): Promise<void> {
  const copies = ouvrirCopies('korea-kr');
  const cours = parCours(lireSections()).slice(0, limite);
  console.log(`Korea : ${cours.length} cours`);
  const entetes = { accept: 'application/json', referer: PAGE };
  const demander = (v: Visite, nature: string, nom: string, s: Section, valide: (c: string) => boolean) =>
    v.demander(`${nature}/${cle(s)}`, (f) => f.post(service(nom), criteres(s)), (c) => c.startsWith('{') && valide(c));
  const anglais = ouvrirVisite(copies, { accueil: `${PAGE}&locale=en`, delaiMs: 1200, entetes });
  await avancer('Korea plans', cours, async (sections) => {
    for (const s of sections.slice(0, SANS_PLAN.test(sections[0]!.titre) ? 1 : ESSAIS)) {
      // La langue tient à la session ouverte : une réponse en coréen veut dire que la session est perdue.
      const infos = objet((await demander(anglais, 'infos', 'findAllLctreSyllaRegPopList', s, (c) => !/"smtNm":"[^"]*학기/.test(c))).corps);
      if (!infos['dsSles361']?.length) throw new ReponseRefusee(`${cle(s)} : cours inconnu du serveur des plans`);
      const etat = objet((await demander(anglais, 'etat', 'findLctreSyllaRegYnChkList', s, () => true)).corps);
      if (String(etat['dsFdbckOpenValidYnList']?.[0]?.['validYn'] ?? '0') === '0') continue;
      const plan = objet((await demander(anglais, 'plan', 'findAllLctreSyllaPopLrnPlanList', s, () => true)).corps);
      if (semainesRemplies(plan) >= 5) return;
    }
  });
  const coreen = ouvrirVisite(copies, { accueil: `${PAGE}&locale=ko`, delaiMs: 1200, entetes });
  await avancer('Korea en coréen', cours, async ([s]) => {
    await demander(coreen, 'infos-ko', 'findAllLctreSyllaRegPopList', s!, (c) => !/"smtNm":"(?:Spring|Fall|Summer|Winter)/.test(c));
  });
  copies.fermer();
}

const nombre = (t: unknown): number | null => {
  const n = parseFloat(String(t ?? ''));
  return Number.isFinite(n) ? n : null;
};

/** Tous les cours de la liste, avec les plans déjà reçus. Les coordonnées du professeur et des assistants ne sont pas lues. */
export function lireKorea(copies: Copies, sections = lireSections()): Cours[] {
  const lues = (nature: string): Map<string, { o: Record<string, Record<string, unknown>[]>; consulteLe: string }> =>
    new Map(copies.toutes(`${nature}/`).map((c) => [c.cle.slice(nature.length + 1), { o: objet(c.corps), consulteLe: c.consulteLe }]));
  const [infos, infosKo, plans] = [lues('infos'), lues('infos-ko'), lues('plan')];
  const jour = [...infos.values()].map((i) => i.consulteLe).sort()[0] ?? new Date().toISOString();
  return [...regrouper(sections, (s) => ({ code: s.code, titre: s.titre, session: sessionDe(s) }))].map(([cleCours, groupe]) => {
    const s = groupe[0]!;
    const siennes = groupe.flatMap((x) => {
      const en = infos.get(cle(x));
      const ko = infosKo.get(cle(x));
      return en || ko ? [{ x, en: en?.o['dsSles361']?.[0], ko: ko?.o['dsSles361']?.[0], consulteLe: (en ?? ko)!.consulteLe }] : [];
    });
    const contenus = new Contenus(motifsDesNoms(new Set(siennes.flatMap((i) => [i.en?.['per001KorNm'], i.ko?.['per001KorNm']]).map((n) => String(n ?? '')))));
    let planEnFichier = false;
    for (const { x, en, ko, consulteLe } of siennes) {
      contenus.nouveauPlan();
      const p: Provenance = { session: sessionDe(x), source: planUrl(x), consulteLe };
      contenus.texte('description', en?.['profSylblCtnt'], p);
      contenus.texte('description', ko?.['profSylblCtnt'], p);
      const plan = plans.get(cle(x))?.o;
      if (!plan) continue;
      if (en?.['fileAtchYn'] === '1') planEnFichier = true;
      const d = plan['dsSles361']?.[0] ?? {};
      const suite = (prefixe: string, n: number): string => Array.from({ length: n }, (_, i) => d[`${prefixe}${i + 1}`] ?? en?.[`${prefixe}${i + 1}`]).filter(Boolean).join('\n');
      contenus.texte('description', en?.['lctreOutliDesc'], p);
      contenus.texte('objectifs', en?.['lrnGoalCtnt'], p);
      contenus.texte('objectifs', suite('syllaAddEngCtntC', 3), p);
      contenus.texte('competences', suite('syllaAddEngCtnt', 3), p);
      contenus.texte('competences', suite('syllaAddCtnt', 3), p);
      contenus.texte('prealables', suite('syllaAddEngCtntB', 4) || en?.['atnlcRqistCtnt'], p);
      contenus.texte('manuels', en?.['txtbkCtnt'], p);
      contenus.texte('manuels', en?.['refbkCtnt'], p);
      for (const w of (plan['dsSles366'] ?? []) as Semaine[]) contenus.semaine(Number(w.lessnWkOdr), w.lctreCtnt, p);
      for (const e of plan['dsSles364'] ?? []) contenus.evaluation(e['evlItemCtnt'], e['evlSco'], p);
      for (const m of plan['dsSles373'] ?? [])
        contenus.manuel(m['referBookDivcd'] === '1' ? 'principal' : 'reference', { titre: m['referBookNm'], auteur: m['authrNm'], editeur: m['pblcmNm'], annee: m['publnYyVal'], isbn: m['isbnVal'] }, p);
    }
    const premier = siennes[0];
    const titreOriginal = siennes.map((i) => i.ko?.['subjtNm']).find(Boolean);
    return complet(
      {
        universite: 'korea-kr',
        cle: cleCours,
        code: s.code,
        codeAncien: null,
        titreOriginal: titreOriginal ? String(titreOriginal).replace(/\((?:영강|English)\)$/i, '') : null,
        titreEn: s.titre.replace(/\s*\(English\)$|^-$/i, '') || null,
        faculte: s.ecole || null,
        departement: s.nomDepartement || null,
        departementOriginal: (siennes.map((i) => i.ko?.['estblDeprtNm']).find(Boolean) as string | undefined) ?? null,
        niveau: niveauDe(groupe.map((x) => x.cycle !== '0136')),
        type: s.type || null,
        // La liste des cycles supérieurs n'a pas de colonne « crédits » : « 3.0(4.0) » dit 3 crédits, 4 heures.
        credits: nombre(s.credits || /^[\d.]+(?=\()/.exec(s.heures)?.[0]),
        heuresCours: nombre(premier?.en?.['thryHrs']),
        heuresLabo: nombre(premier?.en?.['prctsHrs']),
        offres: offresDe(groupe, (x) => ({ session: sessionDe(x), anglais: x.anglais })),
        source: 'https://sugang.korea.ac.kr/',
        consulteLe: premier?.consulteLe ?? jour,
        planEnFichier,
      },
      contenus,
    );
  });
}

/** Les professeurs des fiches « infos ». */
export const professeursKorea = (copies: Copies): string[] =>
  copies.toutes('infos').map((c) => String((JSON.parse(c.corps.toString('utf8')) as { dsSles361?: Record<string, unknown>[] }).dsSles361?.[0]?.['per001KorNm'] ?? ''));
