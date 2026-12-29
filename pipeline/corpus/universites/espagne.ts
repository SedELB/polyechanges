/** Málaga, Séville, Comillas (ICAI) et trois écoles de la Polytechnique de Madrid (UPM) : une liste officielle, et presque toujours un guide en PDF par cours. */
import type { Copie, Copies } from '../copies.js';
import { ficheDeCours, sansDoublon, type Champ, type Entete } from '../fiche.js';
import type { Cours, Offre } from '../modele.js';
import { enLigne, nombre } from '../page.js';
import { pagesPdf } from '../../mvp/partenaires/europe/modele.js';
import { lireProgrammes as lireProgrammesSeville } from '../../mvp/partenaires/europe/universidad-de-sevilla-es.js';
import { lireGuide as lireGuideMalaga } from '../../mvp/partenaires/europe/universidad-de-malaga-es.js';
import { lireGuideUpm } from '../../mvp/partenaires/europe/upm.js';

const MALAGA = 'universidad-de-malaga-es';
const ICAI = 'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es';
const UPM = 'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-';

const offre = (session: string): Offre => ({ session, sections: 1, sectionsEnAnglais: 1 });
const estPdf = (c: Copie | null): c is Copie => c?.corps.subarray(0, 4).toString() === '%PDF';
const lignes = async (c: Copie): Promise<string[]> => (await pagesPdf(c as never)).flat().map((l) => l.trim()).filter(Boolean);
const textes = (lu: { description: string | null; plan: string | null } | null): Map<Champ, string> =>
  new Map<Champ, string>([['description', lu?.description], ['horaire', lu?.plan]].filter((x): x is [Champ, string] => !!x[1]));
/** Une ligne qui n'est qu'un nom de personne, avec son titre s'il y en a un. */
const nomSeul = (l: string): string[] => {
  const nom = l.replace(/^(?:Name|Lecturers?:?|Dr\.|Dra\.|Prof\.|D\.|\*)\s*/gi, '').replace(/^(?:Dr\.|Dra\.|Prof\.)\s*/i, '').replace(/\s*\(.*$/, '').trim();
  return /^\p{Lu}[\p{L}'’.-]+(?: (?:de|del|la|las|los|y|i|\p{Lu}[\p{L}'’.-]*)){1,6}$/u.test(nom) ? [nom] : [];
};

// ---------------------------------------------------------------- Málaga
const semestreAnglais = (t: string): Offre[] => [/Fall|Full year|Annual/i.test(t) && '2026-3', /Spring|Full year|Annual/i.test(t) && '2027-1'].filter((s): s is string => !!s).map(offre);
/** « Objectives and contents » dit ce que le cours couvre, puis la liste des thèmes ; « Course Specifications » n'en parle que parfois. */
export function rubriquesMalaga({ description, plan }: { description: string | null; plan: string | null }): Map<Champ, string> {
  const [objet = '', ...themes] = (plan ?? '').split(/\n?\bContents:?\s*\n?(?=\s*(?:\d|•|-|\p{Lu}))/u);
  const dit = objet.trim();
  const parts: [Champ, string | null][] = dit.length >= 40 ? [['description', dit], ['notes', description]] : [['description', description], ['objectifs', dit]];
  return new Map([...parts, ['horaire', themes.join('\n').trim()] as [Champ, string]].filter((x): x is [Champ, string] => !!x[1]));
}
export async function lireMalaga(copies: Copies): Promise<Cours[]> {
  const c = copies.lire('document/guide.pdf');
  if (!estPdf(c)) return [];
  const pages = await pagesPdf(c as never);
  const periodes = new Map([...pages.flat().join('\n').matchAll(/^CODE (\d+)[^]*?^Period (.+)$/gm)].map((m) => [m[1]!, m[2]!]));
  return sansDoublon(lireGuideMalaga(pages).map((x) =>
    ficheDeCours({ universite: MALAGA, code: x.code, titreEn: x.titre, departement: 'E.T.S.I. Informática', credits: x.credits, niveau: 'premier-cycle', langues: ['en'], offres: semestreAnglais(periodes.get(x.code) ?? ''), ouvertEchange: true }, rubriquesMalaga(x), c),
  ));
}
export async function professeursMalaga(copies: Copies): Promise<string[]> {
  const c = copies.lire('document/guide.pdf');
  if (!estPdf(c)) return [];
  const l = await lignes(c);
  // « NAME » est l'étiquette du titre du cours suivant, pas celle d'une personne.
  return l.flatMap((x, i) => (/^Lecturers?\b/.test(x) ? [x, ...l.slice(i + 1, i + 6)].filter((t) => !/^name\b/i.test(t)).flatMap(nomSeul) : []));
}

// ---------------------------------------------------------------- Comillas (ICAI)
export const LISTE_ICAI = 'https://apps.icai.comillas.edu/exchange/';
export interface LigneIcai { code: string; titre: string; credits: number | null; master: boolean; offres: Offre[]; langues: ('en' | 'es')[]; note: string | null }
export const lignesIcai = (html: string): LigneIcai[] =>
  [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, tr]) => {
    const c = (nom: string): string => enLigne(new RegExp(`<td[^>]*class="col-${nom}"[^>]*>([\\s\\S]*?)</td>`).exec(tr!)?.[1] ?? '');
    const [code, titre, langue] = [c('code'), c('subject'), c('language')];
    if (!code || !titre) return [];
    const note = enLigne(/data-comentario="([^"]*)"/.exec(tr!)?.[1] ?? '');
    return [{
      code, titre, credits: nombre(c('ects').replace(',', '.')), master: c('type') === 'Master', offres: semestreAnglais(c('semester')).map((o) => ({ ...o, sectionsEnAnglais: /English/.test(langue) ? 1 : 0 })),
      langues: [/English/.test(langue) && 'en', /Spanish/.test(langue) && 'es'].filter((l): l is 'en' | 'es' => !!l),
      note: note || null,
    }];
  });
/** Les guides sont dans un dépôt dont l'adresse (`/xmlui`) est interdite aux robots : la liste seule est lue. */
export function lireIcai(copies: Copies): Cours[] {
  const liste = copies.lire('document/offre.html');
  if (!liste) return [];
  return sansDoublon(lignesIcai(liste.corps.toString('utf8')).map((l) =>
    ficheDeCours(
      { universite: ICAI, code: l.code, titreEn: l.titre, credits: l.credits, niveau: l.master ? 'cycles-superieurs' : 'premier-cycle', langues: l.langues, offres: l.offres, ouvertEchange: true },
      new Map(l.note ? [['notes', l.note]] : []), liste,
    ),
  ));
}

// ---------------------------------------------------------------- Polytechnique de Madrid
export interface LigneUpm { code: string; titre: string; credits: number | null; diplome: string; semestre: 1 | 2 | null; guide: string | null }
const enTitre = (t: string): string => enLigne(t).replace(/^[\s–.-]*(?:M\d\s+)?/, '').trim();

export const BASE_ETSIT = 'https://www.etsit.upm.es/internacional/estudiantes-extranjeros/que-asignaturas-puedo-cursar/courses-given-in-english-at-etsit-upm';
/** « …/master-in-telecommunication-engineering.html » : la page ne redonne pas le nom du diplôme. */
const diplomeEtsit = (url: string): string =>
  url.split('/').at(-1)!.replace(/\.html$/, '').split('-').map((m) => (/^(?:in|of|and)$/.test(m) ? m : m[0]!.toUpperCase() + m.slice(1))).join(' ');
export const lignesEtsit = (html: string, diplome: string): LigneUpm[] =>
  [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, tr]) => {
    const cases = [...tr!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => enLigne(m[1]!));
    const i = cases.findIndex((c) => /^\d{8}\**$/.test(c));
    if (i < 0 || !cases[i + 2]) return [];
    const guide = /href="([^"]+\.pdf)"/i.exec(tr!)?.[1];
    return [{ code: cases[i]!.slice(0, 8), titre: enTitre(cases[i + 2]!), credits: nombre(cases[i + 4]?.replace(',', '.')), diplome, semestre: cases[i + 1]?.startsWith('1') ? 1 : cases[i + 1]?.startsWith('2') ? 2 : null, guide: guide ? new URL(guide, BASE_ETSIT).href : null }];
  });

export const LISTE_ETSII = 'https://www.industriales.upm.es/internacional/incoming/courses-taught-in-english/';
/** Les diplômes sont des titres, les semestres des sous-titres, et chaque cours un lien vers son guide. */
export function lignesEtsii(html: string): LigneUpm[] {
  const cours: LigneUpm[] = [];
  let diplome = '';
  let semestre: 1 | 2 | null = null;
  for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>|\b(1st|2nd)(?:\s|&nbsp;|<[^>]*>)*Semester|<a[^>]*href="([^"]*comun_gauss[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    if (m[1]) [diplome, semestre] = [enLigne(m[1]), null];
    else if (m[2]) semestre = m[2] === '1st' ? 1 : 2;
    else {
      const [, code, titre] = /^(\d{8})([\s\S]*)$/.exec(enLigne(m[4]!)) ?? [];
      const avant = cours.at(-1);
      if (code) cours.push({ code, titre: enTitre(titre!), credits: null, diplome, semestre, guide: m[3]! });
      // Un même titre est parfois coupé en deux liens.
      else if (avant?.guide === m[3]) avant.titre = `${avant.titre} ${enLigne(m[4]!)}`.trim();
    }
  }
  return cours.filter((c) => c.titre);
}

export const LISTE_ETSIINF = 'https://emse.fi.upm.es/master-oficial-en-ingenieria-del-software-emse-plan-de-estudios/';
export const lignesEtsiinf = (html: string): LigneUpm[] =>
  [...html.matchAll(/<a[^>]*href="([^"]*comun_gauss[^"]*_(\d{9})_EN_2026-27\.pdf)"[^>]*>([\s\S]*?)<\/a>/g)].map(([, guide, code, titre]) => ({
    code: code!, titre: enLigne(titre!).replace(/\s*\(\d+ ECTS\)$/, ''), credits: nombre(/\((\d+) ECTS\)/.exec(titre!)?.[1]), diplome: 'Master in Software Engineering (EMSE)', semestre: null, guide: guide!.replace('upm.es//', 'upm.es/'),
  })).filter((c) => c.titre);

export const LISTES_UPM = {
  [`${UPM}de-telecomunicacion-etsit-es`]: (html: string, url: string): LigneUpm[] => lignesEtsit(html, diplomeEtsit(url)),
  [`${UPM}industriales-etsii-es`]: lignesEtsii,
  [`${UPM}informaticos-etsiinf-es`]: lignesEtsiinf,
} satisfies Record<string, (html: string, url: string) => LigneUpm[]>;

/** Un cours cité par plusieurs diplômes ou aux deux semestres n'a qu'une fiche. */
export const lireUpm = (universite: keyof typeof LISTES_UPM & string, ouvertEchange: boolean | null) => async (copies: Copies): Promise<Cours[]> => {
  const vus = new Map<string, { ligne: LigneUpm; semestres: Set<1 | 2>; liste: Copie }>();
  for (const liste of copies.toutes('liste/')) {
    for (const ligne of LISTES_UPM[universite]!(liste.corps.toString('utf8'), liste.url)) {
      const deja = vus.get(ligne.code) ?? { ligne, semestres: new Set<1 | 2>(), liste };
      if (ligne.semestre) deja.semestres.add(ligne.semestre);
      vus.set(ligne.code, deja);
    }
  }
  const cours: Cours[] = [];
  for (const { ligne: l, semestres, liste } of vus.values()) {
    const pdf = l.guide ? copies.lire(`page/${l.guide}`) : null;
    const feuilles = estPdf(pdf) ? await pagesPdf(pdf as never) : null;
    const lu = feuilles && lireGuideUpm(feuilles);
    // Les guides de 2026-2027 disent le semestre sur leur première page.
    const dit = semestres.size ? null : /^SEMESTER\n(FIRST|SECOND)\b/m.exec(feuilles?.[0]?.map((x) => x.trim()).join('\n') ?? '')?.[1];
    if (dit) semestres.add(dit === 'FIRST' ? 1 : 2);
    cours.push(ficheDeCours({
      universite, code: l.code, titreEn: l.titre, departement: l.diplome || null, credits: l.credits ?? lu?.credits ?? null, niveau: /^(?:55|95)/.test(l.code) ? 'premier-cycle' : 'cycles-superieurs', langues: ['en'],
      offres: [...semestres].sort().map((s) => offre(s === 1 ? '2026-3' : '2027-1')), ...(ouvertEchange !== null && { ouvertEchange }),
    }, textes(lu), lu ? pdf! : liste));
  }
  return cours;
};
export async function professeursUpm(copies: Copies): Promise<string[]> {
  const noms: string[] = [];
  for (const c of copies.toutes('page/')) {
    if (!estPdf(c)) continue;
    const l = await lignes(c);
    noms.push(...l.flatMap((x) => nomSeul(/^(.+?) - \S+@\S+$/.exec(x)?.[1] ?? '')));
    const i = l.findIndex((x) => /^(?:2\.1\. |TEACHING STAFF|PROFESSORS)/i.test(x));
    const fin = l.findIndex((x, j) => j > i && /^(?:\* (?:Las|The)|3\. |GA_)/.test(x));
    if (i >= 0) noms.push(...l.slice(i + 1, fin > 0 ? fin : i + 30).flatMap((x) => nomSeul(x.replace(/\s+(?:\S*\d\S*|\S+@\S+|-).*$/, ''))));
  }
  return noms;
}

// ---------------------------------------------------------------- Séville, école supérieure d'ingénieurs (ETSI)
const SEVILLE = 'universidad-de-sevilla-es';
export interface LigneSeville { code: string; ligne: string; titre: string | null; diplome: string; credits: number | null; session: string | null }

/** La liste des cours en anglais, un tableau par diplôme : tous n'ont pas de colonne pour les crédits, le semestre ou le titre anglais seul. */
export function lignesSeville(texte: readonly string[]): LigneSeville[] {
  const lues: LigneSeville[] = [];
  let [diplome, tete, debut] = ['', '', 0];
  for (const [i, l] of texte.entries()) {
    if (/^(?:Bachelor|Master)['’]s degree/i.test(l)) [diplome, debut] = [l, lues.length];
    if (/^Code\b.*Name in/i.test(l)) tete = l;
    // « All subjects have 5 ECTS except Entrepreneurship (3 ECTS) », sous le tableau.
    const tous = /^All (?:courses|subjects) (?:are|have)(?: of)? (\d+) ECTS(?: except (\p{L}+) \((\d+))?/iu.exec(l);
    if (tous) for (const x of lues.slice(debut)) x.credits ??= Number(tous[2] && x.ligne.toLowerCase().includes(tous[2].toLowerCase()) ? tous[3] : tous[1]);
    const code = /^(\d{7,8}) \S/.exec(l)?.[1];
    if (!code) continue;
    // Un titre trop long continue sur les lignes suivantes : le semestre est au bout de la dernière.
    const n = texte.slice(i + 1).findIndex((t) => /^\d{7,8} |^All |^C1:|^\d+$|^Jefatura|degree/.test(t) && !/^[12]$/.test(t));
    const ligne = [l, ...texte.slice(i + 1, n < 0 ? undefined : i + 1 + n)].join(' ').slice(code.length + 1);
    const fin = /Semester/i.test(tete) ? /^(.*?)(?: (\d(?:,\d)?))? ([12])(?= |$)/.exec(ligne) : null;
    lues.push({ code, ligne, titre: /Spanish/i.test(tete) ? null : (fin?.[1] ?? ligne), diplome, credits: fin?.[2] ? Number(fin[2].replace(',', '.')) : null, session: fin && (fin[3] === '1' ? '2026-3' : '2027-1') });
  }
  return lues;
}

/** Toutes les matières de l'école, contenu et programme détaillé compris ; celles de la liste se donnent en anglais. */
export async function lireSeville(copies: Copies): Promise<Cours[]> {
  const [liste, programmes] = [copies.lire('document/liste.pdf'), copies.lire('document/programmes.html')];
  if (!estPdf(liste) || !programmes) return [];
  const anglais = new Map(lignesSeville(await lignes(liste)).map((l) => [l.code, l]));
  const entete = (code: string, titre: string, l: LigneSeville | undefined): Entete => ({
    universite: SEVILLE, code, titreEn: titre, niveau: code.length === 7 ? 'premier-cycle' : 'cycles-superieurs', credits: l?.credits ?? null, langues: [l || titre.endsWith('(EN)') ? 'en' : 'es'],
    offres: l?.session ? [offre(l.session)] : [], ...(l && { ouvertEchange: true }),
  });
  const lus = lireProgrammesSeville(programmes.corps.toString('utf8')).map((f) =>
    ficheDeCours({ ...entete(f.code, f.titre, anglais.get(f.code)), departement: f.diplome }, new Map([['description', f.description], ['horaire', f.plan]].filter((x): x is [Champ, string] => !!x[1])), programmes));
  const vus = new Set(lus.map((c) => c.code));
  // Les cours d'un master tout neuf ne sont que dans la liste.
  for (const l of anglais.values()) if (l.titre && !vus.has(l.code)) lus.push(ficheDeCours({ ...entete(l.code, l.titre, l), departement: l.diplome }, new Map(), liste));
  return sansDoublon(lus);
}
