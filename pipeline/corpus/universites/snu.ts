/**
 * Seoul National University : les recueils officiels « 교과목 개요 » (2024, bac et cycles supérieurs), avec le résumé de
 * chaque cours en coréen et en anglais. Les plans détaillés sont derrière une file d'attente (sugang.snu.ac.kr) : ils ne
 * sont pas lus.
 */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { complet, Contenus, regrouper, titreNu } from '../assembler.js';
import { type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours, Niveau, Provenance } from '../modele.js';
import { enLignes, type LignePdf, type Mot, recoller, vocabulaire } from '../pdf.js';

const executer = promisify(execFile);
const DOSSIER = 'https://www.snu.ac.kr/webdata/uploads/kor/file/2025/04';
export const RECUEILS = [
  { cle: 'pdf/bac', url: `${DOSSIER}/Undergraduate_Course_Summary_2024.pdf`, niveau: 'premier-cycle', page: 'https://www.snu.ac.kr/academics/undergraduate/curriculum' },
  { cle: 'pdf/cycles-superieurs', url: `${DOSSIER}/Graduate_Course_Summary_2024.pdf`, niveau: 'cycles-superieurs', page: 'https://www.snu.ac.kr/academics/graduate/curriculum' },
] as const;

/** Les listes officielles des cours : code, titres et crédits. Elles nomment quelques centaines de cours sans résumé. */
export const LISTES = [
  { cle: 'pdf/liste-bac', url: `${DOSSIER}/Undergraduate_Course_List_2024.pdf` },
  { cle: 'pdf/liste-cycles-superieurs', url: `${DOSSIER}/Graduate_Course_List_2024.pdf` },
] as const;

export async function telechargerSnu(): Promise<void> {
  const copies = ouvrirCopies('snu-kr');
  const visite = ouvrirVisite(copies, { delaiMs: 3000 });
  for (const r of [...RECUEILS, ...LISTES]) {
    const { corps } = await visite.demander(r.cle, (f) => f.get(r.url), (c) => c.startsWith('%PDF'));
    console.log(`SNU ${r.cle} : ${(corps.length / 1e6).toFixed(1)} Mo`);
  }
  copies.fermer();
}

export interface FicheSnu {
  code: string;
  titreOriginal: string;
  titreEn: string;
  /** « 3-3-0 » : crédits, heures de cours, heures de laboratoire. */
  charge: string | null;
  college: string;
  departement: string;
  ko: string;
  en: string;
  page: number;
}

// Une étoile marque les cours à thème variable.
const CODE = /^(?:[★☆*＊]\s*)?((?:[A-Z]\d{4}|[A-Z]?\d{2,4}[A-Z]?)\.\d{3,6}[A-Z]?)(\*{0,2})(?=\s|$)/;
const CHARGE = /\s*(\d+(?:\.\d+)?)\s*[-－–—]\s*(\d+(?:\.\d+)?)\s*[-－–—]\s*(\d+(?:\.\d+)?)\s*/;
/** Les tirets d'une autre police arrivent parfois après les chiffres : « 3 3 0– – ». */
const CHARGE_DEFAITE = /\s(\d)[\s–-]+(\d)[\s–-]+(\d)[\s–-]*$/;
const coreen = (t: string): number => (t.match(/[가-힣]/g) ?? []).length;
const latin = (t: string): number => (t.match(/[A-Za-z]/g) ?? []).length;

/** « 공과대학(College of Engineering) » → l'anglais si l'université le donne. */
export const nomAnglais = (t: string): string => /\(([A-Za-z].*)\)\s*$/.exec(t)?.[1]?.trim() ?? t.trim();

/** Le haut de page : la faculté à gauche, le département à droite, séparés par le plus grand vide. */
export function enTete(mots: readonly Mot[]): [string, string] {
  const m = [...mots].sort((a, b) => a.x - b.x);
  let coupe = m.length;
  let vide = 12;
  for (let i = 1; i < m.length; i++) {
    const v = m[i]!.x - (m[i - 1]!.x + m[i - 1]!.l);
    if (v > vide) [coupe, vide] = [i, v];
  }
  const texte = (p: Mot[]): string => enLignes(p, 4).map((l) => l.t).join(' ').trim();
  return [texte(m.slice(0, coupe)), texte(m.slice(coupe))];
}

/** Les fiches d'un recueil. Une fiche commence à une ligne « code titre crédits » et peut continuer dans la colonne suivante. */
export function lireRecueil(pages: readonly { largeur: number; hauteur: number; mots: readonly Mot[] }[]): FicheSnu[] {
  type Brouillon = { code: string; titre: string[]; corps: LignePdf[]; college: string; departement: string; page: number };
  const brouillons: Brouillon[] = [];
  let college = '';
  let departement = '';
  let courant: Brouillon | null = null;
  pages.forEach(({ largeur, hauteur, mots }, n) => {
    const milieu = largeur / 2;
    const haut = mots.filter((m) => m.y > hauteur * 0.94);
    const [gauche, droite] = enTete(haut.filter((m) => m.h > 4));
    if (gauche || droite) {
      if (droite && droite !== departement) courant = null;
      [college, departement] = [gauche || college, droite || departement];
    }
    const corps = mots.filter((m) => m.y <= hauteur * 0.94 && m.y > hauteur * 0.045);
    for (const colonne of [corps.filter((m) => m.x < milieu - 4), corps.filter((m) => m.x >= milieu - 4)]) {
      const lignes = enLignes(colonne);
      // Le texte commence au bord de la colonne, le code un peu après, le titre une soixantaine de points plus loin.
      const bord = Math.min(...lignes.map((l) => l.x));
      const estTitre = (l: LignePdf | undefined): boolean => l !== undefined && l.x - bord >= 50;
      lignes.forEach((l, i) => {
        const c = CODE.exec(l.t);
        if (c && (l.x - bord >= 2.5 || l.h < 9.3)) {
          // Un titre sur deux lignes entoure son code : la première ligne est au-dessus.
          const dessus = lignes[i - 1];
          const debut = estTitre(dessus) && dessus!.y - l.y <= 8 ? dessus : undefined;
          if (debut && courant?.corps.at(-1) === debut) courant.corps.pop();
          else if (debut && courant?.titre.at(-1) === debut.t) courant.titre.pop();
          courant = { code: c[1]!, titre: [...(debut ? [debut.t] : []), l.t.slice(c[0].length)], corps: [], college, departement, page: n + 1 };
          brouillons.push(courant);
        } else if (courant && courant.corps.length === 0 && estTitre(l)) courant.titre.push(l.t);
        else if (courant) courant.corps.push(l);
      });
    }
  });
  const mots = vocabulaire(brouillons.flatMap((b) => b.corps.map((l) => l.t.replace(/-$/, '- '))));
  return brouillons.map((b) => {
    const tout = b.titre.join(' ').replace(/\s+/g, ' ').trim();
    const motif = CHARGE.test(tout) ? CHARGE : CHARGE_DEFAITE;
    const charge = (b.titre.map((l) => motif.exec(l)).find(Boolean) ?? motif.exec(tout))?.slice(1, 4).join('-') ?? null;
    // Le titre coréen est sur les premières lignes, avec les crédits ; l'anglais suit.
    const lignesTitre = b.titre.map((t) => t.replace(motif, ' ').trim()).filter(Boolean);
    const premiereAnglaise = lignesTitre.findIndex((t, i) => i > 0 && coreen(t) === 0 && latin(t) > 0);
    const coupe = premiereAnglaise < 0 ? lignesTitre.length : premiereAnglaise;
    // Le corps : les paragraphes coréens, puis les paragraphes anglais.
    const debutAnglais = b.corps.findIndex((l, i) => latin(l.t) > 8 && coreen(l.t) === 0 && b.corps.slice(i, i + 3).every((x) => coreen(x.t) <= 2));
    const fin = debutAnglais < 0 ? b.corps.length : debutAnglais;
    const texte = (ls: LignePdf[]): string => recoller(ls.map((l) => l.t), mots);
    return {
      code: b.code,
      titreOriginal: lignesTitre.slice(0, coupe).join(' '),
      titreEn: recoller(lignesTitre.slice(coupe), mots),
      charge,
      college: b.college,
      departement: b.departement,
      ko: texte(b.corps.slice(0, fin)),
      en: texte(b.corps.slice(fin)),
      page: b.page,
    };
  });
}

export interface LigneListe {
  code: string;
  titreOriginal: string;
  titreEn: string;
  charge: string;
  niveau: Niveau;
  faculte: string;
  departement: string;
  departementOriginal: string;
  page: number;
}

/** Les cours d'une liste : « 716.915 과학교육언어론(Theories of Science Literacy) 3－3－0 », sur une à quatre lignes, en deux colonnes. */
export function lireListeOfficielle(pages: readonly { largeur: number; hauteur: number; mots: readonly Mot[] }[]): LigneListe[] {
  return pages.flatMap(({ largeur, hauteur, mots }, n) => {
    const milieu = largeur / 2;
    // En haut : le cycle, la faculté et le département, en coréen puis en anglais.
    const zones = enLignes(mots.filter((m) => m.y > hauteur * 0.94)).slice(0, 2).map((l) => mots.filter((m) => Math.abs(m.y - l.y) <= 3).sort((a, b) => a.x - b.x));
    const decouper = (ligne: Mot[] | undefined): string[] => {
      const parts: Mot[][] = [];
      for (const m of ligne ?? []) {
        const p = parts.at(-1);
        const dernier = p?.at(-1);
        if (p && dernier && m.x - dernier.x - dernier.l < 14) p.push(m);
        else parts.push([m]);
      }
      return parts.map((p) => enLignes(p)[0]?.t ?? '');
    };
    const [ko, en] = [decouper(zones[0]), decouper(zones[1])];
    const niveau: Niveau | null = /학사/.test(ko[0] ?? '') ? 'premier-cycle' : /대학원/.test(ko[0] ?? '') ? 'cycles-superieurs' : null;
    if (!niveau) return [];
    // Une faculté au nom long touche le département : « College of Natural Sciences Department of … ».
    const [faculte = '', departement = ''] = en[2] ? [en[1], en[2]] : (en[1] ?? '').split(/ (?=Department of|School of)/);
    const corps = mots.filter((m) => m.y <= hauteur * 0.94 && m.y > hauteur * 0.045);
    return [corps.filter((m) => m.x < milieu + 4), corps.filter((m) => m.x >= milieu + 4)].flatMap((colonne) => {
      const lignes = enLignes(colonne, 4).map((l) => l.t);
      return lignes.flatMap((l, i): LigneListe[] => {
        const c = CODE.exec(l);
        if (!c) return [];
        let tout = l.slice(c[0].length);
        for (let j = i + 1; j <= i + 4 && !CHARGE.test(tout) && lignes[j] && !CODE.test(lignes[j]!); j++) tout += ` ${lignes[j]}`;
        const charge = CHARGE.exec(tout);
        if (!charge) return [];
        const titre = tout.slice(0, charge.index).replace(/\s+/g, ' ').trim();
        const m = /^(.*?[가-힣].*?)\s*\(\s*(\(?[A-Za-z0-9].*)\)$/.exec(titre) ?? /^(.*[가-힣]\S*(?: \d+)?)\s+([A-Z][^가-힣]*)$/.exec(titre);
        if (!m) return [];
        return [{ code: c[1]!, titreOriginal: m[1]!.trim(), titreEn: m[2]!.trim(), charge: charge.slice(1, 4).join('-'), niveau, faculte, departement, departementOriginal: (ko[2] ?? '').replace(/^[\dA-Z.]+\s*/, ''), page: n + 1 }];
      });
    });
  });
}

/** « 컴퓨터공학부(Dept. of Computer Science & Engineering ) » → les deux noms. */
function deuxNoms(t: string): { ko: string | null; en: string } {
  const en = nomAnglais(t).replace(/\s+/g, ' ');
  const ko = t.replace(/\([A-Za-z].*$/, '').trim();
  return { ko: /[가-힣]/.test(ko) ? ko : null, en: en.replace(/^\((.*)\)$/, '$1') };
}

async function lireDansUnProcessus<T>(copies: Copies, cle: string): Promise<T[]> {
  if (!copies.a(cle)) return [];
  const { stdout } = await executer(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('../cli/lire-recueil.ts', import.meta.url)), cle], { maxBuffer: 1 << 28 });
  return JSON.parse(stdout) as T[];
}

/** Tous les cours des deux recueils, puis ceux que seule la liste officielle nomme. Un code présent dans les deux recueils est offert aux deux cycles. */
export async function lireSnu(copies: Copies): Promise<Cours[]> {
  // La lecture d'un recueil occupe un processeur une vingtaine de secondes : un processus par PDF.
  const [recueils, listes] = await Promise.all([
    Promise.all(RECUEILS.map(async (r) => (await lireDansUnProcessus<FicheSnu & { consulteLe: string }>(copies, r.cle)).map((f) => ({ ...f, r })))),
    Promise.all(LISTES.map(async (r) => (await lireDansUnProcessus<LigneListe & { consulteLe: string }>(copies, r.cle)).map((f) => ({ ...f, r })))),
  ]);
  const decrits = new Set(recueils.flat().map((f) => f.code));
  const seuls = new Map(listes.flat().filter((l) => !decrits.has(l.code)).map((l) => [l.code, l]));
  const sansResume = [...seuls.values()].map((l): Cours => {
    const [credits, heuresCours, heuresLabo] = l.charge.split('-').map(Number);
    return {
      universite: 'snu-kr', cle: l.code, code: l.code, codeAncien: null, titreOriginal: l.titreOriginal, titreEn: l.titreEn, faculte: l.faculte || null,
      departement: l.departement || null, departementOriginal: l.departementOriginal || null, niveau: l.niveau, type: null, credits: credits ?? null,
      heuresCours: heuresCours ?? null, heuresLabo: heuresLabo ?? null, offres: [], source: `${l.r.url}#page=${l.page}`, consulteLe: l.consulteLe,
      planEnFichier: false, textes: [], semaines: [], evaluations: [], manuels: [],
    };
  });
  return [...regrouper(recueils.flat(), (f) => ({ code: f.code, titre: f.titreOriginal || f.titreEn, session: '2024' }))].map(([cle, fiches]): Cours => {
    const f = fiches[0]!;
    const contenus = new Contenus([]);
    for (const x of fiches) {
      const p: Provenance = { session: null, source: `${x.r.url}#page=${x.page}`, consulteLe: x.consulteLe };
      // Un résumé qui ne fait que répéter le titre n'en est pas un.
      if (titreNu(x.ko) !== titreNu(x.titreOriginal)) contenus.texte('description', x.ko, p);
      contenus.texte('description', x.en, p);
    }
    const [credits, heuresCours, heuresLabo] = f.charge?.split('-').map(Number) ?? [];
    const niveaux = new Set<Niveau>(fiches.map((x) => x.r.niveau));
    const departement = deuxNoms(f.departement);
    return complet(
      {
        universite: 'snu-kr',
        cle,
        code: f.code,
        codeAncien: null,
        titreOriginal: f.titreOriginal || null,
        titreEn: f.titreEn || null,
        faculte: deuxNoms(f.college).en || null,
        departement: departement.en || null,
        departementOriginal: departement.ko,
        niveau: niveaux.size > 1 ? 'mixte' : f.r.niveau,
        type: null,
        credits: credits ?? null,
        heuresCours: heuresCours ?? null,
        heuresLabo: heuresLabo ?? null,
        offres: [],
        source: `${f.r.url}#page=${f.page}`,
        consulteLe: f.consulteLe,
        planEnFichier: false,
      },
      contenus,
    );
  }).concat(sansResume);
}
