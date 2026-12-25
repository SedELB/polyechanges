/**
 * Lecteurs des catalogues d'Asie jamais lus avant le 22 déc. 2026 (Singapour, Inde, Malaisie, Thaïlande, Vietnam).
 * Chacun tire d'une page officielle ce qu'elle publie : un champ absent reste `null`, rien n'est déduit.
 */
import * as cheerio from 'cheerio';
import { z } from 'zod';
import { normalizeText } from '../../provenance/snapshotText.js';
import type { CoursCollecte } from './coursHotes.js';

export interface CoursLuAsie {
  code: string;
  titre: string;
  credits: number | null;
  heures: string | null;
  niveau: CoursCollecte['niveau'];
  description: string | null;
  /** Sujets ou objectifs publiés à part de la description. */
  plan: string | null;
  fermeAuBac?: true;
  horsListe?: true;
}

/** Informatique, génie électrique et mathématiques, comme pour la Corée. */
const NTU_MATIERES = /^(SC|CZ|CE|CB|EE|IE|IM|MH)\d{4}/;
const UTM_CODE = /^((?:SE|SC)[A-Z]{2}\d{4})\s*[-–]\s*(.+)$/;
const CHULA_ENTETE = /^((?:2102|2110|2140|2143|2147|2182|2190|2301)\d{3})\*?\s+(.+?)\s+(\d+(?:\.\d+)?)\s?\((\d+)-(\d+)-(\d+)\)$/;
const VINUNI_MATIERES = /^(COMP|ELEC|MATH|CECS|DASC|IDEA)\s?\d{4}/;

const texteOuNul = (t: string): string | null => (normalizeText(t).length >= 20 ? normalizeText(t) : null);
const nombreOuNul = (t: string | undefined): number | null => (t && Number.isFinite(Number(t)) && Number(t) > 0 ? Number(t) : null);

/** « 3 h de cours et 2 h de laboratoire par semaine » ; `null` quand rien n'est publié. */
export function heuresParSemaine(cours: number, travauxDiriges: number, laboratoire: number): string | null {
  const parts = [
    cours > 0 && `${cours} h de cours`,
    travauxDiriges > 0 && `${travauxDiriges} h de travaux dirigés`,
    laboratoire > 0 && `${laboratoire} h de laboratoire`,
  ].filter((p): p is string => p !== false);
  if (parts.length === 0) return null;
  const debut = parts.slice(0, -1).join(', ');
  return `${debut ? `${debut} et ` : ''}${parts.at(-1)!} par semaine`.replace(/(\d)\.(\d)/g, '$1,$2');
}

/** Garde, pour un code lu plusieurs fois, l'exemplaire dont la description est la plus longue. */
export function sansDoublons<T extends CoursLuAsie>(cours: readonly T[]): T[] {
  const parCode = new Map<string, T>();
  for (const c of cours) {
    const deja = parCode.get(c.code);
    if (!deja || (c.description?.length ?? 0) > (deja.description?.length ?? 0)) {
      parCode.set(c.code, { ...c, credits: c.credits ?? deja?.credits ?? null, heures: c.heures ?? deja?.heures ?? null });
    }
  }
  return [...parCode.values()].sort((a, b) => (a.code < b.code ? -1 : 1));
}

/** NTU (Singapour), page « Content of Courses » d'une année de programme : un tableau par cours. */
export function lireNtuSg(html: string): CoursLuAsie[] {
  const $ = cheerio.load(html);
  return $('table').toArray().flatMap((t) => {
    const [code = '', titre = '', charge = ''] = $(t).find('tr').first().find('td').toArray().map((c) => normalizeText($(c).text()));
    if (!NTU_MATIERES.test(code) || !titre) return [];
    const texte = $(t).find('td[width="650"]').last().text();
    return [
      { code, titre, credits: nombreOuNul(/([\d.]+)\s*AU/.exec(charge)?.[1]), heures: null, niveau: 'premier-cycle' as const, description: texteOuNul(texte), plan: null },
    ];
  });
}

/** SUTD, page d'un cours : la description, puis des rubriques (« Learning Objectives », « Topics Covered »…). */
export function lireSutd(html: string): CoursLuAsie | null {
  const $ = cheerio.load(html);
  const m = /^(\d{2}\.\d{3}[A-Z]*)\s+(.+)$/.exec(normalizeText($('h1').first().text()));
  if (!m) return null;
  const longueur = (e: Parameters<typeof $>[0]): number => $(e).text().length;
  const principal = $('.richText').toArray().sort((a, b) => longueur(b) - longueur(a))[0];
  const blocs = principal ? $(principal).children().toArray() : [];
  let rubrique = '';
  const textes: Record<string, string[]> = {};
  for (const b of blocs) {
    const t = normalizeText($(b).is('ul, ol') ? $(b).find('li').toArray().map((li) => normalizeText($(li).text())).join('; ') : $(b).text());
    if (/^h[2-6]$/i.test(b.tagName)) rubrique = t.toLowerCase().replace(/:$/, '');
    else if (t) (textes[rubrique] ??= []).push(t);
  }
  const de = (r: RegExp): string => Object.entries(textes).filter(([k]) => r.test(k)).flatMap(([, v]) => v).join(' ');
  const description = de(/^$|^(course )?(description|overview)/);
  const sujets = de(/topics|syllabus|course content/);
  const objectifs = de(/objectives|outcomes/);
  return {
    code: m[1]!,
    titre: m[2]!,
    credits: nombreOuNul(/credits?:?\s*(\d+)/i.exec($.text())?.[1]),
    heures: null,
    niveau: m[1]!.startsWith('51.') ? null : 'premier-cycle',
    description: texteOuNul(description) ?? texteOuNul(sujets) ?? texteOuNul(objectifs),
    plan: texteOuNul(description) ? texteOuNul(sujets) : null,
  };
}

/**
 * IIT Delhi, page d'un département : code et titre, crédits (cours-travaux dirigés-laboratoire), contenu.
 * Le premier chiffre du code donne le cycle (« Courses of Study 2025-2026 », 2.1) : 1000 à 4000 au bac, 5000 et plus aux
 * cycles supérieurs. Les 5000 « are not open to other students », les 6000 « are normally not open to UG students ».
 */
export function lireIitDelhi(html: string): CoursLuAsie[] {
  const $ = cheerio.load(html);
  return $('h4.ct').toArray().flatMap((h) => {
    const m = /^([A-Z]{3}\d{4}):\s*(.+)$/.exec(normalizeText($(h).text()));
    if (!m) return [];
    const suite = $(h).nextUntil('h4.ct');
    const milliers = Number(m[1]![3]);
    const charge = /([\d.]+)\s*credits?\s*\(([\d.]+)-([\d.]+)-([\d.]+)\)/.exec(normalizeText(suite.filter('.csub').text()));
    return [
      {
        code: m[1]!,
        titre: m[2]!,
        credits: nombreOuNul(charge?.[1]),
        heures: charge ? heuresParSemaine(Number(charge[2]), Number(charge[3]), Number(charge[4])) : null,
        niveau: milliers <= 4 ? ('premier-cycle' as const) : ('cycles-superieurs' as const),
        description: texteOuNul(suite.filter('.cct').text()),
        plan: null,
        ...((milliers === 5 || milliers === 6) && { fermeAuBac: true as const }),
      },
    ];
  });
}

/** IIT Guwahati, structure du programme : code (lien vers la fiche), titre, cours, travaux dirigés, laboratoire, crédits. */
export function lireListeIitGuwahati(html: string): (Omit<CoursLuAsie, 'description' | 'plan'> & { lien: string })[] {
  const $ = cheerio.load(html);
  return $('tr').toArray().flatMap((tr) => {
    const cellules = $(tr).children('td').toArray();
    const lien = $(tr).find('a').first().attr('href');
    const [code = '', titre = '', ...charge] = cellules.map((c) => normalizeText($(c).text()));
    if (!/^(CS|MA|EE)\s?\d{3,4}[A-Z]?$/.test(code) || !titre || !lien) return [];
    const [l, t, p, c] = charge.map(Number);
    const lu = charge.length >= 4 && [l, t, p, c].every((x) => Number.isFinite(x));
    return [{ code, titre, credits: lu ? c! || null : null, heures: lu ? heuresParSemaine(l!, t!, p!) : null, niveau: 'premier-cycle' as const, lien }];
  });
}

/** IIT Guwahati, fiche d'un cours : le programme (« Syllabus »), sans la bibliographie, qui nomme des auteurs. */
export function lireFicheIitGuwahati(html: string): string | null {
  const texte = normalizeText(cheerio.load(html)('td').filter((_, e) => /Syllabus/.test(cheerio.load(e).text())).first().text());
  const m = /Syllabus\s*:?\s*(.+?)(?:(?:Texts?|Text ?[Bb]ooks?|TEXTS?|References?|Reference ?[Bb]ooks?)\s*:|$)/.exec(texte);
  return m ? texteOuNul(m[1]!) : null;
}

const coursIitBombay = z.object({
  crsecode: z.string(),
  crsename: z.string(),
  totcred: z.number().nullable(),
  description: z.string().nullable(),
});

/** IIT Bombay, données de la page « Courses » du département d'informatique (les noms d'enseignants ne sont pas lus). */
export function lireIitBombay(json: unknown): CoursLuAsie[] {
  return z.array(coursIitBombay).parse(json).map((c) => ({
    code: normalizeText(c.crsecode).replace(/^([A-Z]{2,3})(\d)/, '$1 $2'),
    titre: normalizeText(c.crsename),
    credits: c.totcred || null,
    heures: null,
    niveau: null,
    // Une parenthèse qui nomme un enseignant n'est pas reprise.
    description: texteOuNul(cheerio.load((c.description ?? '').replace(/<(br|\/li|\/p)\b[^>]*>/gi, ' ')).text().replace(/\([^()]*\bProf\.[^()]*\)/g, '')),
    plan: null,
  }));
}

/** Universiti Malaya, guide du programme : code, titre, crédits, « Medium of Instruction », résumé. Anglais seulement. */
export function lireUm(pages: readonly string[][]): CoursLuAsie[] {
  const lignes = pages.flat().filter((l) => !/^\d{1,3}$/.test(l.trim()) && !/^-{10,}/.test(l));
  // Un cours commence par son code, suivi de près par « Credit: » (ailleurs, le code est dans un tableau ou un préalable).
  const debuts = lignes.flatMap((l, i) => (/^W[A-Z]{2}\d{4}\b/.test(l) && lignes.slice(i + 1, i + 6).some((x) => /^Credits?:/i.test(x)) && !/^W[A-Z]{2}\d{4}\b/.test(lignes[i + 1] ?? '') ? [i] : []));
  return debuts.flatMap((d, k) => {
    const bloc = lignes.slice(d, debuts[k + 1] ?? lignes.length);
    const fin = bloc.findIndex((l) => /^Credits?:/i.test(l));
    const code = /^W[A-Z]{2}\d{4}/.exec(bloc[0]!)![0];
    const titre = normalizeText(`${bloc[0]!.slice(code.length)} ${bloc.slice(1, fin).join(' ')}`);
    const corps = bloc.slice(fin).join('\n');
    if (!titre || !/Medium of Instruction:\s*English/i.test(corps)) return [];
    const resume = /Synopsis of Course Contents?\s*([\s\S]+?)(?=\nAssessment|$)/i.exec(corps)?.[1] ?? '';
    return [
      { code, titre, credits: nombreOuNul(/Credits?:\s*(\d+)/i.exec(corps)?.[1]), heures: null, niveau: 'premier-cycle' as const, description: texteOuNul(resume), plan: null },
    ];
  });
}

/** Universiti Teknologi Malaysia, guide du 1er cycle : résumés (« Course synopsis ») et crédits des tableaux. */
export function lireUtm(pages: readonly string[][]): CoursLuAsie[] {
  const lignes = pages.flat().map((l) => l.replace(/Undergraduate Handbook \(Curriculum and Syllabus\).*$/, '').trim());
  const credits = new Map<string, number>();
  for (const l of lignes) {
    const m = /^(?:\d+\s+)?((?:SE|SC)[A-Z]{2}\d{4})\s+[^-–].*?\s(\d{1,2})(?:\s|$)/.exec(l);
    if (m) credits.set(m[1]!, Number(m[2]));
  }
  const fin = /^(GRADUATION CHECKLIST|COURSE SYNOPSIS|CORE COURSES|ELECTIVE COURSES|YEAR \d|NO\.|Code Course|BACHELOR OF|\d{4}\/\d{4,})/i;
  const cours: CoursLuAsie[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const m = UTM_CODE.exec(lignes[i]!);
    if (!m) continue;
    const texte: string[] = [];
    for (let j = i + 1; j < lignes.length && !UTM_CODE.test(lignes[j]!) && !fin.test(lignes[j]!); j++) texte.push(lignes[j]!);
    // « Pre-requisite : SECJ2203 Software Engineering, SECV2223 Web » : la liste continue tant que la ligne finit par une virgule.
    if (/^Pre-?requisites?\s*:/i.test(texte[0] ?? '')) while (/,$|\bWeb$/.test(texte.shift() ?? '')) continue;
    const description = texteOuNul(texte.join(' '));
    cours.push({ code: m[1]!, titre: normalizeText(m[2]!), credits: credits.get(m[1]!) ?? null, heures: null, niveau: 'premier-cycle', description, plan: null });
  }
  return cours;
}

/** Chulalongkorn, programme international ICE : « 2190422 Database Systems 2(2-0-4) » puis la description. */
export function lireChula(pages: readonly string[][]): CoursLuAsie[] {
  const debut = pages.findIndex((p) => /COURSES DESCRIPTIONS IN/.test(p.join(' ')) && /INFORMATION AND COMMUNICATION/.test(p.join(' ')));
  const fin = pages.findIndex((p, i) => i > debut && /AEROSPACE\s+ENGINEERING/.test(p.join(' ')));
  if (debut < 0 || fin < 0) throw new Error('Chulalongkorn : la section ICE est introuvable');
  const lignes = pages.slice(debut, fin).flatMap((p) => p.slice(1));
  const cours: CoursLuAsie[] = [];
  for (let i = 0; i < lignes.length; i++) {
    const m = CHULA_ENTETE.exec(lignes[i]!);
    if (!m) continue;
    let j = i + 1;
    let titre = m[2]!;
    // La fin d'un titre long passe à la ligne : courte, sans ponctuation.
    if (/^(?:[A-Z]|and |of |for |in )[^;.,:]{0,34}$/.test(lignes[j] ?? '') && !/^\d{7}/.test(lignes[j + 1] ?? '')) titre += ` ${lignes[j++]}`;
    const texte: string[] = [];
    for (; j < lignes.length && !/^\d{7}\b/.test(lignes[j]!); j++) if (!/^(CONDITION|PRER|COREQ|Co-?requisite)/i.test(lignes[j]!)) texte.push(lignes[j]!);
    const description = texteOuNul(texte.join(' ').replace(/(\w)- (?=[a-z])/g, '$1-'));
    cours.push({ code: m[1]!, titre: normalizeText(titre), credits: nombreOuNul(m[3]), heures: heuresParSemaine(Number(m[4]), 0, Number(m[5])), niveau: 'premier-cycle', description, plan: null });
  }
  return cours;
}

/** VinUniversity, liste des cours ouverts aux échanges (feuille CECS) : les colonnes sont trouvées par leur titre. */
export function lireVinuni(rangees: readonly string[][]): CoursLuAsie[] {
  const e = rangees.findIndex((r) => r.some((c) => /^course code/i.test(c.trim())));
  if (e < 0) throw new Error('VinUniversity : la ligne des titres de colonnes est introuvable');
  const colonne = (r: RegExp): number => rangees[e]!.findIndex((c) => r.test(c.trim()));
  const [code, titre, credits, description] = [/^course code/i, /^course title/i, /^credit/i, /^course description/i].map(colonne) as [number, number, number, number];
  return rangees.slice(e + 1).flatMap((r) => {
    const c = normalizeText(r[code] ?? '');
    // Une rangée sans titre ne donne que le code (ELEC3030) : il n'y a rien à afficher.
    if (!VINUNI_MATIERES.test(c) || !normalizeText(r[titre] ?? '')) return [];
    return [
      { code: c, titre: normalizeText(r[titre] ?? ''), credits: nombreOuNul(normalizeText(r[credits] ?? '')), heures: null, niveau: /\s?[1-4]\d{3}$/.test(c) ? ('premier-cycle' as const) : null, description: texteOuNul(r[description] ?? ''), plan: null },
    ];
  });
}
