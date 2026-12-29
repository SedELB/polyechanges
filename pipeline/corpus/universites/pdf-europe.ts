/** Dublin et Gand publient leurs cours en PDF : une liste par école pour les étudiants en visite, ou une fiche par cours. */
import { pagesPdf } from '../../mvp/partenaires/europe/modele.js';
import type { Copie, Copies } from '../copies.js';
import { etiquettes, ficheDeCours, nomsDe, rubriques, sansDoublon, sansPhrases, type Champ } from '../fiche.js';
import { languesDe } from '../langue-europe.js';
import type { Cours, Niveau } from '../modele.js';
import { nombre } from '../page.js';

const lignesPdf = async (c: Copie): Promise<string[]> => (await pagesPdf(c as never)).flat().map((l) => l.trim()).filter(Boolean);

// ---------------------------------------------------------------- Dublin
const DUBLIN = 'trinity-college-dublin-ie';
/** « Smester 1 » : la faute est dans une liste officielle. */
const SEMESTRE = String.raw`(?:Semester ?1 ?(?:&|and|\+) ?(?:Semester )?2|Se?mester ?[12]|Full[- ]Year|All Year|Year[- ]?long)`;
const CODE = String.raw`[A-Z]{2,4}\d{2}(?:[A-Z]\d{2}|\d{2,3}[A-Z]?)`;
const CREDITS = String.raw`(\d{1,2}(?:\.\d+)?)`;
const DEBUT = String.raw`\b(${CODE})\s+((?:(?!\b${CODE}\b).){3,140}?)\s+`;
/** Selon l'école, les crédits viennent avant ou après la session ; « German Language 1 Semester 1 5 » ne se lit que d'une façon. */
const AVANT = new RegExp(`${DEBUT}${CREDITS}\\s+(${SEMESTRE})(?!\\d)`, 'g');
const APRES = new RegExp(`${DEBUT}(${SEMESTRE})\\s+${CREDITS}(?!\\d)`, 'g');
const compter = (t: string, motif: string): number => [...t.matchAll(new RegExp(motif, 'g'))].length;
export interface ModuleDublin { code: string; titre: string; credits: number; sessions: string[] }
/** Les modules d'une liste, dans l'ordre. Une ligne sans crédits ni session n'est pas un module qu'on puisse dater : elle est laissée. */
export function modulesDublin(texte: string): ModuleDublin[] {
  const t = texte.replace(/\s+/g, ' ');
  const apres = compter(t, `${SEMESTRE} (?:5|10|15|20)\\b`) > compter(t, `\\b(?:5|10|15|20) ${SEMESTRE}`);
  return [...t.matchAll(apres ? APRES : AVANT)].map((m) => {
    const [credits, quand] = apres ? [m[4]!, m[3]!] : [m[3]!, m[4]!];
    const sessions = [/1|full|all|long/i.test(quand) && '2026-3', /2|full|all|long/i.test(quand) && '2027-1'].filter((s) => s !== false);
    return { code: m[1]!, titre: m[2]!.replace(/\s*\(\d+ ?ECTS?\)$/i, ''), credits: Number(credits), sessions };
  });
}
/** Le premier chiffre du code est l'année : 1 à 4 au bac, 5 et plus après. */
const niveauDublin = (code: string): Niveau => (/^[A-Z]+[1-4]/.test(code) ? 'premier-cycle' : 'cycles-superieurs');
export async function lireDublin(copies: Copies): Promise<Cours[]> {
  const parCode = new Map<string, Cours>();
  for (const c of copies.toutes('page/')) {
    const ecole = decodeURIComponent(c.url.split('/').at(-1)!).replace(/\.pdf$/i, '').replace(/-/g, ' ').replace(/^./, (l) => l.toUpperCase());
    for (const m of modulesDublin((await lignesPdf(c)).join(' '))) {
      const offres = m.sessions.map((session) => ({ session, sections: 1, sectionsEnAnglais: 1 }));
      const deja = parCode.get(m.code);
      if (deja) deja.offres.push(...offres.filter((o) => !deja.offres.some((x) => x.session === o.session)));
      else parCode.set(m.code, ficheDeCours({ universite: DUBLIN, code: m.code, titreEn: m.titre, departement: ecole, credits: m.credits, niveau: niveauDublin(m.code), langues: ['en'], offres, ouvertEchange: true }, new Map(), c));
    }
  }
  return [...parCode.values()];
}

// ---------------------------------------------------------------- Gand
const GAND = 'ghent-university-be';
const ETIQUETTES_GAND = etiquettes({
  description: 'Position of the course|Contents|Keywords', prealables: 'Initial competences', objectifs: 'Final competences', methode: 'Teaching methods|Extra information on the teaching methods', manuels: 'Study material|References',
  evaluation: 'Assessment moments|Examination methods in case of periodic assessment during the first examination period|Extra information on the examination methods|Calculation of the examination mark',
  rien: 'Conditions for credit contract|Conditions for exam contract|Course content-related study coaching|Examination methods in case of periodic assessment during the second examination period|Examination methods in case of permanent assessment|Possibilities of retake in case of permanent assessment|Teaching languages|Course size|Study time',
});
export function ficheGand(lignes: readonly string[], c: Pick<Copie, 'url' | 'consulteLe'>): Cours | null {
  const tete = /^(.+?)\s*\(([A-Z]\d{6})\)/.exec(lignes.slice(0, 4).join(' '));
  if (!tete) return null;
  const texte = lignes.join('\n');
  const debut = lignes.findIndex((l) => l === 'Keywords');
  const langues = languesDe(/Teaching languages\n([\s\S]*?)\n(?:Keywords|Position of the course)/.exec(texte)?.[1]);
  const offertes = /Course offerings [^\n]*\n([\s\S]*?)\nLecturers in/.exec(texte)?.[1] ?? '';
  const programmes = /Offered in the following programmes[^\n]*\n([\s\S]*?)\nTeaching languages/.exec(texte)?.[1] ?? '';
  // La fiche ne nomme pas le département : le premier programme qui offre le cours sert à le classer. Sans programme, elle écrit « null ».
  const programme = programmes.split('\n')[0]?.replace(/^null$|\s*\(main subject.*$|\s+[\d.]+\s+[A-Z, ]+$/g, '').trim() || null;
  const [bac, maitrise] = [/Bachelor/.test(programmes), /Master/.test(programmes)];
  const quand = [/semester 1|year/i.test(offertes) && '2026-3', /semester 2|year/i.test(offertes) && '2027-1'].filter((s) => s !== false);
  const net = lignes.slice(debut < 0 ? lignes.length : debut).filter((l) => !/^(?:\d{0,2}\(Approved\)|\d{1,2}|\.)$/.test(l)).map((l) => l.replace(/\s*\(Approved\)/g, ''));
  const parts: Map<Champ, string> = rubriques(net, ETIQUETTES_GAND);
  return ficheDeCours({ universite: GAND, code: tete[2]!, titreEn: tete[1]!, departement: programme, credits: nombre(/^Credits ([\d.]+)/m.exec(texte)?.[1]), niveau: bac === maitrise ? 'mixte' : bac ? 'premier-cycle' : 'cycles-superieurs', langues, offres: quand.map((session) => ({ session, sections: 1, sectionsEnAnglais: Number(langues.includes('en')) })) }, parts, c, 'en');
}
export async function lireGand(copies: Copies): Promise<Cours[]> {
  const cours: Cours[] = [];
  for (const c of copies.toutes('page/')) {
    const f = ficheGand(await lignesPdf(c), c);
    if (f) cours.push(f);
  }
  return sansDoublon(cours);
}

// ---------------------------------------------------------------- Nantes
const NANTES = 'ecole-centrale-nantes-fr';
/** Les diplômes que ses trois pages « Exchange Study Programme » ouvrent : les options d'ingénieur, sept masters, les deux dernières années du bac. */
const OUVERTS_NANTES = /syllabus-(?:o[dp]-|bsc[23]|coro-(?:dassip|imaro)-|c-eng-mse-|m-eng-(?:am|ep)-|m-tech-oe-|m-tech-amasone-m1)/;
const ETIQUETTES_NANTES = etiquettes({
  prealables: 'Requirements|Prérequis', objectifs: 'Objectives|Objectifs', description: 'Course contents|Plan de l’enseignement|Plan de l\'enseignement', manuels: 'Course material|Bibliographie', evaluation: 'Assessment|Évaluation',
  rien: 'Skills developed through this course|Skills assessed through this course|Sustainable Development Goals (SDGs) covered by this course|Sustainable Development and Social Responsibility Positioning|LANGUAGE OF',
});
const PIED_NANTES = /^ENGINEERING PROGRAMME$|ENGINEERING PROGRAMME - .*\d{4}$|^\d*This syllabus is not a legally binding|^[A-Z &]+ - .* - \d{2}\/\d{2}\/\d{4} ?\d*$|^INSTRUCTION ECTS|^(?:Individual|Collective) assessment\s*:?$/;
const RESPONSABLE = /^LEAD PROFESSOR(?:\(S\))?\s*:\s*(.*)$/;
const CHARGE_NANTES = /^((?:English|French)(?:\s*[/,&]\s*(?:English|French))?)\s+(\d+(?:\.\d+)?|-)\s+((?:(?:\d+|null) hrs\s*)+)$/;
const LIVRES_NANTES = /^(?:recommended (?:texts?|reading)|further reading|(?:main )?references?\b|bibliography|suggested reading|text ?books?\b)/i;

/** Les options donnent leurs rubriques dans l'ordre ; les masters et le bac, le texte d'abord et les noms des rubriques ensuite. */
export function ficheNantes(lignes: readonly string[], programme: string, c: Pick<Copie, 'cle' | 'consulteLe'>): Cours | null {
  // Le PDF porte un nom de fichier qui change à chaque mise à jour : l'adresse du syllabus, elle, reste.
  const url = c.cle.replace(/^page\//, '');
  const iProf = lignes.findIndex((l) => RESPONSABLE.test(l));
  const iTitre = lignes.findIndex((l) => /^.{3,}\[[A-Za-z0-9_\- ]+\]$/.test(l));
  // Un titre long tient sur deux lignes : le code finit la seconde.
  const tete = /^(.*)\[([A-Za-z0-9_\- ]+)\]$/.exec(iTitre >= 0 ? lignes[iTitre]! : lignes.slice(0, Math.max(0, iProf)).join(' '));
  if (iProf < 0 || !tete?.[1]?.trim()) return null;
  const quand = lignes.find((l) => /(?:Autumn|Spring) Semester/i.test(l)) ?? '';
  const annee = Number(/(20\d\d)\s*[/-]\s*20\d\d/.exec(quand)?.[1] ?? /(20\d\d)\s*[/-]\s*20\d\d/.exec(programme)?.[1] ?? 2026);
  const charge = lignes.map((l) => CHARGE_NANTES.exec(l)).find(Boolean);
  const langues = languesDe(charge?.[1]);
  const offres = [/Autumn/i.test(quand) && `${annee}-3`, /Spring/i.test(quand) && `${annee + 1}-1`].filter((s) => s !== false).map((session) => ({ session, sections: 1, sectionsEnAnglais: langues.length ? Number(langues.includes('en')) : null }));
  // Le nom d'un master peut finir seul sur la ligne suivante : « (AMASONE) ».
  const iMaster = lignes.findIndex((l) => /^Master Programme/.test(l));
  const net = lignes.filter((l, i) => !(iMaster >= 0 && i === iMaster + 1 && l.length < 40 && !/[.:]$/.test(l)) && i !== iTitre && i !== iProf && l !== quand && !PIED_NANTES.test(l) && !CHARGE_NANTES.test(l) && !/^(?:ENGINEERING - O[DP]|Master Programme|BACHELOR OF SCIENCE)/.test(l));
  const enOrdre = /syllabus-o[dp]-/.test(url);
  let parts: Map<Champ, string>;
  if (enOrdre) parts = rubriques(net, ETIQUETTES_NANTES);
  else {
    const noms = net.findIndex((l) => ETIQUETTES_NANTES.has(l.toLowerCase()));
    const corps = noms < 0 ? net : net.slice(0, noms);
    const livres = corps.findIndex((l) => LIVRES_NANTES.test(l));
    // Au bac, les livres sont entre le nom du diplôme et « Course material ».
    const [diplome, materiel] = [lignes.findIndex((l) => /^BACHELOR OF SCIENCE/.test(l)), lignes.indexOf('Course material')];
    const cites = diplome > iProf && materiel > diplome ? lignes.slice(diplome + 1, materiel) : [];
    parts = new Map<Champ, string>([['description', corps.slice(0, livres < 0 ? undefined : livres).join('\n')], ['manuels', [...(livres < 0 ? [] : corps.slice(livres)), ...cites].join('\n')]]);
  }
  const heures = charge?.[3]!.match(/\d+|null/g)?.map((h) => Number(h) || 0) ?? [];
  const noms = ['de cours', 'de travaux dirigés', 'de laboratoire', 'de projet', 'd’examen'];
  if (heures.some((h) => h > 0)) parts.set('notes', `Volume horaire : ${heures.flatMap((h, i) => (h > 0 ? [`${h} h ${noms[i]}`] : [])).join(', ')}`);
  const premier = /syllabus-(?:bsc\d|ei1-)/.test(url);
  return ficheDeCours({ universite: NANTES, code: tete[2]!.trim(), titreEn: tete[1]!.trim(), departement: programme.replace(/\s*20\d\d.*$/, '') || null, credits: nombre(charge?.[2]?.replace('-', '')), niveau: premier ? 'premier-cycle' : 'cycles-superieurs', langues, offres, ...(OUVERTS_NANTES.test(url) && { ouvertEchange: true }) }, parts, { url, consulteLe: c.consulteLe });
}
/** « OD INFOSI », « YEAR 1 », les noms et les dates de la page de titre ne sont pas le nom du programme. */
export const programmeNantes = (page: readonly string[], url: string): string => {
  const annee = page.find((l) => /^20\d\d\s*[/-]\s*20\d\d$/.test(l)) ?? '';
  const i = page.findIndex((l) => /^(?:Specialisation|Professional) option$/i.test(l));
  const corps = i >= 0 ? page.slice(i + 1) : /syllabus-bsc/.test(url) ? ['Bachelor of Science in Engineering'] : page.filter((l) => /^[A-Z][A-Z ,&-]{8,}$/.test(l) && !/^(?:MASTER OF|TECHNOLOGY AND|PROGRAMME SUPERVISOR|YEAR|ENGINEERING PROGRAMME)/.test(l));
  const nom = corps.join(' ').replace(/\s+/g, ' ').trim();
  return `${nom === nom.toUpperCase() ? nom.charAt(0) + nom.slice(1).toLowerCase() : nom} ${annee}`.trim();
};
const pagesNantes = async (c: Copie): Promise<string[][]> => (await pagesPdf(c as never)).map((p) => p.map((l) => l.trim()).filter(Boolean));
export async function lireNantes(copies: Copies): Promise<Cours[]> {
  const cours: Cours[] = [];
  for (const c of copies.toutes('page/')) {
    const pages = await pagesNantes(c);
    const programme = programmeNantes(pages[0] ?? [], c.cle);
    const debuts = pages.flatMap((p, i) => (p.some((l) => RESPONSABLE.test(l)) ? [i] : []));
    for (const [n, i] of debuts.entries()) {
      const f = ficheNantes(pages.slice(i, debuts[n + 1] ?? pages.length).flat(), programme, c);
      if (f) cours.push(f);
    }
  }
  // Un cours de deux options garde la fiche ouverte aux étudiants en échange.
  return sansDoublon(cours.sort((a, b) => Number(b.ouvertEchange === true) - Number(a.ouvertEchange === true)));
}
export async function professeursNantes(copies: Copies): Promise<string[]> {
  const noms: string[] = [];
  for (const c of copies.toutes('page/')) for (const p of await pagesNantes(c)) for (const l of p) noms.push(...nomsDe(RESPONSABLE.exec(l)?.[1]));
  return sansPhrases(noms);
}
