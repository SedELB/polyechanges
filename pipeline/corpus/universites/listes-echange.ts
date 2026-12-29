/** Les universités qui publient la liste des cours ouverts aux étudiants d'échange : Tongji, VinUniversity, Tohoku, CityU. */
import { lireFeuille } from '../../mvp/partenaires/xlsx.js';
import { complet, Contenus, offresDe, parCle } from '../assembler.js';
import type { Copie, Copies } from '../copies.js';
import { telechargerDocuments } from '../documents.js';
import { estPdf, pagesDe, paragraphe } from '../guides.js';
import type { Cours, Offre } from '../modele.js';
import { motifsDesNoms, semainesDe } from '../nettoyage.js';
import { enLigne, nombre, socle } from '../page.js';
import { DOCUMENTS } from '../sources.js';

const telechargeur = (id: 'tongji-cn' | 'vinuniversity-vn' | 'tohoku-jp' | 'cityu-hk') => (): Promise<void> => telechargerDocuments(id, DOCUMENTS[id]);
export const telechargerTongji = telechargeur('tongji-cn');
export const telechargerVinuni = telechargeur('vinuniversity-vn');
export const telechargerTohoku = telechargeur('tohoku-jp');
export const telechargerCityu = telechargeur('cityu-hk');

/** Les rangées d'un tableau, chacune avec ses liens. */
export const tableau = (html: string): { cases: string[]; liens: string[] }[] =>
  [...html.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map((r) => ({
    cases: [...r[0].matchAll(/<t[dh]\b[\s\S]*?<\/t[dh]>/gi)].map((c) => enLigne(c[0])),
    liens: [...r[0].matchAll(/href="([^"]+)"/g)].map((l) => l[1]!.replaceAll('&amp;', '&')),
  }));

/** Les rangées de chaque tableau, une case fusionnée étant répétée partout où elle s'étend : les colonnes restent alignées. */
export const tableauDeplie = (html: string): string[][] =>
  [...html.matchAll(/<table\b[\s\S]*?<\/table>/gi)].flatMap(([table]) => {
    const suite: { reste: number; texte: string }[] = [];
    return [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map(([rangee]) => {
      const cases: string[] = [];
      const reporter = (): void => {
        for (let s = suite[cases.length]; s && s.reste > 0; s = suite[cases.length]) {
          s.reste--;
          cases.push(s.texte);
        }
      };
      for (const [cellule, attributs] of rangee.matchAll(/<t[dh]\b([^>]*)>[\s\S]*?<\/t[dh]>/gi)) {
        reporter();
        const etendue = (nom: string): number => Number(new RegExp(`${nom}\\s*=\\s*["']?(\\d+)`, 'i').exec(attributs!)?.[1] ?? 1) || 1;
        const [texte, reste] = [enLigne(cellule), etendue('rowspan') - 1];
        for (let k = etendue('colspan'); k > 0; k--) {
          suite[cases.length] = { reste, texte };
          cases.push(texte);
        }
      }
      reporter();
      return cases;
    });
  });

export interface RangeeTongji { code: string; ancien: string | null; titreEn: string; titreZh: string | null; credits: number | null; heures: number | null; niveau: Cours['niveau']; anglais: boolean; sessions: number[] }

const CHINOIS = /[\p{Script=Han}（(【《][^a-z]*\p{Script=Han}[^a-z]*/iu;
/** « CPR6017 », « 2000325… » : à Tongji, les codes de cycles supérieurs. Ne sert que si la page ne dit pas le niveau. */
const CODE_SUPERIEUR = /^(?:[A-Z]{3}[6-9]|[12]000\d{6,})/;

/** Chaque école a ses colonnes : elles sont trouvées par leur titre, et le niveau par la rangée qui annonce la liste. */
export function lireEcoleTongji(html: string): { ecole: string | null; cours: RangeeTongji[] } {
  const ecole = /<title>\s*([^<]*?)\s*[-–]\s*同济/.exec(html.replace(/^\uFEFF/, ''))?.[1]?.replace(/&amp;/g, '&') ?? null;
  const cours: RangeeTongji[] = [];
  let colonnes: Record<string, number> | null = null;
  let annonce: Cours['niveau'] | null = null;
  // Le titre chinois est parfois seul sur sa rangée, avant ou après le titre anglais du même code.
  const chinois = new Map<string, string>();
  for (const cases of tableauDeplie(html)) {
    const ligne = [...new Set(cases)].join(' ');
    if (new Set(cases.filter(Boolean)).size <= 2 && /bachelor|master|\bmba\b|ph\.?d|doctora|graduate/i.test(ligne)) {
      annonce = /bachelor|undergraduate/i.test(ligne) ? (/master/i.test(ligne) ? 'mixte' : 'premier-cycle') : 'cycles-superieurs';
      continue;
    }
    if (/course name|course title/i.test(ligne)) {
      const trouver = (r: RegExp): number => cases.findIndex((c) => r.test(c));
      colonnes = {
        code: trouver(/^(?:new )?course (?:code|id|number)|\bcode$/i), ancien: cases.findIndex((c, i) => /^course id/i.test(c) && cases.slice(0, i).some((x) => /^new course id/i.test(x))),
        zh: trouver(/course name.*(?:chn|chinese|中文)|^课程名/i), en: trouver(/course (?:name|title)(?!.*(?:chn|chinese|中文))/i),
        credit: trouver(/credit/i), semaine: trouver(/(?:weekly hours|hours? per week)/i), langue: trouver(/language/i), session: trouver(/sem\s?ester$|^term$/i), niveau: trouver(/^level/i),
      };
      continue;
    }
    // Une seule case étalée sur toute la rangée : une note.
    if (!colonnes || new Set(cases.filter(Boolean)).size < 2) continue;
    const lire = (c: string): string => cases[colonnes![c]!] ?? '';
    // « 5.00018E+12 » : un code abîmé par un tableur n'identifie plus rien.
    const code = /^\d[\d.]*E\+/i.test(lire('code')) ? '' : lire('code').replace(/\s+/g, '');
    const nom = lire('en').replace(/^-\s*/, '');
    const zh = lire('zh') || (CHINOIS.exec(nom)?.[0].trim() ?? '');
    if (code && zh) chinois.set(code, zh);
    const titreEn = nom.replace(CHINOIS, ' ').replace(/\s+/g, ' ').trim();
    if (!/[a-z]{3}/i.test(titreEn) || /:$|^course name$/i.test(titreEn)) continue;
    const n = lire('niveau');
    const session = lire('session');
    cours.push({
      code, ancien: lire('ancien') || null, titreEn, titreZh: zh || null, credits: nombre(lire('credit')), heures: nombre(lire('semaine')),
      niveau: /bachelor|undergrad/i.test(n) ? (/master|ph\.?d/i.test(n) ? 'mixte' : 'premier-cycle') : /master|ph\.?d|doctor|graduate/i.test(n) ? 'cycles-superieurs' : (annonce ?? (CODE_SUPERIEUR.test(code) ? 'cycles-superieurs' : 'premier-cycle')),
      // « Bilingual » : « the teaching language on class is in Chinese and the teaching materials are in English ».
      anglais: /english/i.test(lire('langue')),
      sessions: [/spring/i.test(session) ? 1 : 0, /fall|autumn/i.test(session) ? 3 : 0].filter(Boolean),
    });
  }
  return { ecole, cours: cours.map((c) => ({ ...c, titreZh: c.titreZh ?? chinois.get(c.code) ?? null })) };
}

/** « 2026-2027 1 10025603 电力工程 Electric Power Engineering Compulsory 48 3 English 1-16 Nobody Known » : la liste d'une session. */
const RANGEE_SESSION = /^(\d{4})-(\d{4}) ([12]) (\S+) (\S*\p{Script=Han}\S*) (.+?) (?:(Elective|Compulsory|Fundamental|Practice) )?\d+ (\d+(?:\.\d+)?) (English|Bilingual)\b/u;

export function lireSessionTongji(lignes: readonly string[], niveau: Cours['niveau']): (RangeeTongji & { session: string; type: string | null })[] {
  // Un titre long ou plusieurs professeurs débordent sur les lignes suivantes.
  const rangees = lignes.reduce<string[]>((r, l) => (/^\d{4}-\d{4} [12] /.test(l) ? [...r, l] : r.length ? [...r.slice(0, -1), `${r.at(-1)} ${l}`] : r), []);
  return rangees.flatMap((l) => {
    const m = RANGEE_SESSION.exec(l);
    if (!m) return [];
    const [, debut, fin, moitie, code, titreZh, titreEn, type, credits, langue] = m;
    return [{
      code: /E\+/.test(code!) ? '' : code!, ancien: null, titreEn: titreEn!, titreZh: titreZh!, credits: nombre(credits), heures: null, niveau, anglais: langue === 'English',
      sessions: [], session: moitie === '1' ? `${debut}-3` : `${fin}-1`, type: type ?? null,
    }];
  });
}

export async function lireTongji(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  const ajouter = (r: RangeeTongji & { type?: string | null }, departement: string | null, sessions: readonly string[], { url, consulteLe }: Copie): void => {
    // Quelques cours sont publiés sans code : leur titre sert de clé.
    const cle = r.code || `sans-code ${r.titreEn}`;
    const offres: Offre[] = sessions.map((session) => ({ session, sections: 1, sectionsEnAnglais: r.anglais ? 1 : 0 }));
    const deja = cours.get(cle);
    if (deja) {
      for (const o of offres) if (!deja.offres.some((x) => x.session === o.session)) deja.offres.push(o);
      return;
    }
    cours.set(cle, complet(socle({ universite: 'tongji-cn', cle, code: r.code || '—', codeAncien: r.ancien, titreEn: r.titreEn, titreOriginal: r.titreZh, departement, niveau: r.niveau, type: r.type ?? null, credits: r.credits, heuresCours: r.heures, offres, source: url, consulteLe }), new Contenus([])));
  };
  // La liste définitive d'une session d'abord : la page du bureau des échanges n'est qu'une orientation.
  for (const copie of copies.toutes('document/electronique-')) {
    const niveau = copie.cle.includes('-bac-') ? 'premier-cycle' : 'cycles-superieurs';
    for (const r of lireSessionTongji((await pagesDe(copie.corps)).flat(), niveau)) ajouter(r, 'College of Electronic and Information Engineering (CEIE)', [r.session], copie);
  }
  for (const copie of copies.toutes('page/')) {
    const { ecole, cours: rangees } = lireEcoleTongji(copie.corps.toString('utf8'));
    for (const r of rangees) {
      // Sans code, crédits ni heures (collège de propriété intellectuelle) : le sujet d'une séance, pas un cours.
      if (r.code || r.credits !== null || r.heures !== null) ajouter(r, ecole, r.sessions.map((s) => `2026-${s}`), copie);
    }
  }
  return [...cours.values()];
}

/** CityU : un tableau par département, sous « Tentative Course Offered List of Semester A, 2026/27 ». */
export function lireListeCityu(page: string): { session: string; cours: { code: string; titre: string; departement: string }[] } {
  // Quelques tirets y sont encodés deux fois : « Animation I â\x80\x93 Basic ».
  const html = page.replace(/[\u00c2-\u00f4][\u0080-\u00bf]+/g, (s) => Buffer.from(s, 'latin1').toString('utf8'));
  const [, semestre, annee] = /Offered List of Semester ([AB]), (\d{4})\//.exec(enLigne(html)) ?? [];
  if (!semestre) throw new Error('CityU : la page n’annonce plus de semestre');
  const cours = html.split(/<h2\b/i).slice(1).flatMap((partie) => {
    const departement = enLigne(`<h2${partie.split(/<\/h2>/i)[0]}`);
    // Le lien porte le code entier, même quand son texte est coupé (« EF432 » pour EF4327).
    return tableau(partie).flatMap(({ cases: [affiche = '', titre = ''], liens: [lien] }) => {
      const code = (/\/course\/([a-z]+\d+[a-z]?)\.htm/i.exec(lien ?? '')?.[1] ?? affiche).toUpperCase();
      return /^[A-Z]{2,4}\d{4}[A-Z]?$/.test(code) && titre ? [{ code, titre, departement }] : [];
    });
  });
  return { session: semestre === 'A' ? `${annee}-3` : `${Number(annee) + 1}-1`, cours };
}

export function lireCityu(copies: Copies): Cours[] {
  const rangees = [...copies.toutes('document/semestre-')].flatMap((copie) => {
    const { session, cours } = lireListeCityu(copie.corps.toString('utf8'));
    return cours.map((c) => ({ ...c, session, copie }));
  });
  return [...parCle(rangees, (c) => c.code)].map(([code, siennes]) => {
    const [c] = siennes as [(typeof siennes)[number]];
    // « The medium of instruction and assessment at the University is English », sauf décision contraire : les cours de langue.
    const anglais = c.departement !== 'Language Centre';
    return complet(socle({ universite: 'cityu-hk', cle: code, code, titreEn: c.titre, departement: c.departement, niveau: 'premier-cycle', offres: offresDe(siennes, (x) => ({ session: x.session, anglais })), source: c.copie.url, consulteLe: c.copie.consulteLe }), new Contenus([]));
  });
}

/** VinUniversity : la liste des cours de chaque session, un collège par feuille. */
export function lireListeVinuni(rangees: readonly string[][]): { code: string; titre: string; credits: number | null; prealables: string; description: string }[] {
  const e = rangees.findIndex((r) => r.some((c) => /^course code/i.test(c.trim())));
  if (e < 0) return [];
  const colonne = (m: RegExp): number => rangees[e]!.findIndex((c) => m.test(c.trim()));
  const [code, titre, credits, prealables, description] = [/^course code/i, /^course title/i, /^credit/i, /^pre-?requisite/i, /^course description/i].map(colonne) as [number, number, number, number, number];
  return rangees.slice(e + 1).flatMap((r) => {
    const c = (r[code] ?? '').replace(/\s+/g, '');
    const t = (r[titre] ?? '').replace(/\s+/g, ' ').trim();
    const n = nombre(r[credits]);
    // La liste publie « 3010 » crédits pour deux cours : illisible, donc rien.
    return /^[A-Z]{2,5}\d/.test(c) && t ? [{ code: c, titre: t, credits: n !== null && n <= 30 ? n : null, prealables: r[prealables] ?? '', description: r[description] ?? '' }] : [];
  });
}

const COLLEGES: Record<string, string> = { CBM: 'College of Business and Management', CBM_MBA: 'College of Business and Management', CAS: 'College of Arts and Sciences', CECS: 'College of Engineering and Computer Science', CHS: 'College of Health Sciences' };
export function lireVinuniversity(copies: Copies): Cours[] {
  const cours = new Map<string, Cours>();
  for (const { cle: nom, corps, url, consulteLe } of copies.toutes('document/').sort((a, b) => b.cle.localeCompare(a.cle))) {
    const session = /printemps-(\d{4})/.exec(nom) ? `${/\d{4}/.exec(nom)![0]}-1` : `${/\d{4}/.exec(nom)?.[0]}-3`;
    for (const [feuille, college] of Object.entries(COLLEGES)) {
      let rangees: string[][];
      try {
        rangees = lireFeuille(corps, feuille);
      } catch {
        continue; // Le printemps n'a pas de feuille MBA.
      }
      for (const r of lireListeVinuni(rangees)) {
        const offre = { session, sections: 1, sectionsEnAnglais: 1 };
        const deja = cours.get(r.code);
        if (deja) {
          if (!deja.offres.some((o) => o.session === session)) deja.offres.push(offre);
          continue;
        }
        const contenus = new Contenus([]);
        const p = { session, source: url, consulteLe };
        contenus.texte('description', r.description, p, 'en');
        contenus.texte('prealables', r.prealables, p, 'en');
        cours.set(r.code, complet(socle({ universite: 'vinuniversity-vn', cle: r.code, code: r.code, titreEn: r.titre, faculte: college, niveau: feuille === 'CBM_MBA' ? 'cycles-superieurs' : 'premier-cycle', credits: r.credits, offres: [offre], source: url, consulteLe }), contenus));
      }
    }
  }
  return [...cours.values()];
}

/** Tohoku (JYPE) : « School | Course Name | Code | Day | Instructor … » ; la rangée de l'école ne se répète pas. */
export function lireListeTohoku(html: string): { ecole: string | null; titre: string; code: string; professeur: string; plan: string | null; annule: boolean }[] {
  let ecole: string | null = null;
  return tableau(html).flatMap(({ cases, liens }) => {
    // « *IEHE = Institute for Excellence in Higher Education » : sa première rangée renvoie au guide de japonais, sans code.
    if (/^IEHE\b/.test(cases[0] ?? '')) ecole = 'Institute for Excellence in Higher Education';
    const i = cases.findIndex((c) => /^[A-Z]{2,4}\d{2,}[A-Z]?\d*$/.test(c));
    if (i < 1) return [];
    if (i >= 2 && !/^IEHE\b/.test(cases[i - 2]!)) ecole = cases[i - 2]!.replace(/\*$/, '');
    const titre = cases[i - 1]!.replace(/\s*(?:※|Updated:).*$/, '').replace(/\s*\(Quarter Subject\)/, '').trim();
    return [{ ecole, titre, code: cases[i]!, professeur: cases[i + 2] ?? '', plan: liens.find((l) => /\.pdf$/i.test(l)) ?? null, annule: /has been cancell?ed/i.test(cases[i - 1]!) }];
  });
}

/** Une ligne identique dans cinq plans ou plus est une étiquette du formulaire ou une consigne générale. */
export function lignesCommunes(plans: readonly (readonly string[])[], minimum = 5): Set<string> {
  const fois = new Map<string, number>();
  for (const lignes of plans) for (const l of new Set(lignes)) fois.set(l, (fois.get(l) ?? 0) + 1);
  return new Set([...fois].filter(([, n]) => n >= minimum).map(([l]) => l));
}

const ENTETE_TOHOKU = /^(?:Course(?: Numbering| Title| Description.*|code\/number)?|Course (?:Objectives and|of Media Class|code\/number)|Year|Subject(?: \(J\))?|Subjects\/Considerations for|Credit\(s\)|Credits?|Instructor.*|Media Class Subjects|Essential Subjects|Main Subjects|Practical business|Eligib.*|Language.*|Summary\/ Learning Goals|\(J\)|Relevance to Other|Taking the Class(?: \(J\))?|Preparation and Review ?(?:\(J\))?|Evaluation methods and|criteria(?: \(J\))?|Textbooks and references|Title Author Publisher.*|URL|ＵＲＬ|Attached File|Office Hours ?(?:\(J\))?|Contact.*|in the email address\.|Notes|Class Subject|Objectives and Summary of|Class|Goal of Study|Categories|Day.{0,3}Period|Semester|In Addition|Last Update|Purpose\/Abstract|\d{4}\/\d\d\/\d\d .*UNIVERSAL PASSPORT.*|https?:\/\/unipa\..*|[○◯]|Google ?Classroom.*|Goal|Contents and progress schedule of the class|Grading|Books required\/referenced|(?:Contents of|Study time for) preparation and review|How to contact.*|Not specified.*|None specified\.?|English|Practical Skill\/Hands-on|Other|Comments?|\d ?Credits?|First semester \d+|Second semester \d+)$/i;

export async function lireTohoku(copies: Copies): Promise<Cours[]> {
  const cours = new Map<string, Cours>();
  // « jype-course-information-2026-fall » : une liste par session, la plus récente d'abord.
  const rangees = copies.toutes('liste/').flatMap((liste) => {
    const s = /(20\d\d)-(spring|fall)/.exec(liste.cle);
    return s ? lireListeTohoku(liste.corps.toString('utf8')).filter((c) => !c.annule).map((c) => ({ ...c, liste, session: `${s[1]}-${s[2] === 'spring' ? 1 : 3}` })) : [];
  });
  rangees.sort((a, b) => (a.session < b.session ? 1 : a.session > b.session ? -1 : 0));
  const lus = new Map<string, { copie: Copie; lignes: string[]; session: string }>();
  for (const { code, plan, liste, session } of rangees) {
    // Avant 2025, le plan est un formulaire bilingue dont les rubriques se mêlent au texte : seule la session compte.
    const copie = plan && session >= '2025-1' && !lus.has(code) ? copies.lire(`page/${new URL(plan, liste.url).href}`) : null;
    const lignes = copie && estPdf(copie.corps) ? (await pagesDe(copie.corps)).flat() : [];
    if (copie && lignes.length) lus.set(code, { copie, lignes, session });
  }
  const formulaire = lignesCommunes([...lus.values()].map((x) => x.lignes));
  for (const [code, siennes] of parCle(rangees, (c) => c.code)) {
    const { copie, lignes, session } = lus.get(code) ?? { copie: null, lignes: [], session: '' };
    // « NOBODY KNOWN,SOMEBODY ELSE » sur une ou deux lignes : les professeurs du plan, en plus de ceux des listes. Les
    // conférenciers sont nommés séance par séance : « 2026/10/06, Nobody Known, Global change and plants ».
    const noms = lignes.flatMap((l, k) => {
      if (/^[A-Z-]{2,}(?: [A-Z-]{2,}){1,3}(?:,|$)/.test(l)) return (/^[A-Z-]+(?:,|$)/.test(lignes[k + 1] ?? '') ? `${l} ${lignes[k + 1]!}` : l).split(',');
      return /^\d{4}\/?\d\d\/\d\d, ([^,]{5,40}),/.exec(l)?.slice(1) ?? [];
    });
    const contenus = new Contenus(motifsDesNoms([...siennes.map((c) => c.professeur), ...noms].map((n) => n.trim()).filter((n) => /\S \S/.test(n))), 'ja');
    if (copie) {
      const p = { session, source: copie.url, consulteLe: copie.consulteLe };
      const utiles = lignes.filter((l) => !ENTETE_TOHOKU.test(l) && !formulaire.has(l));
      // Le plan de cours est imprimé champ après champ, sans étiquette : les séances numérotées en sont séparées.
      const debut = utiles.findIndex((l, k) => /^1\s*[.)]?\s+\S/.test(l) && utiles.slice(k + 1, k + 40).some((x) => /^2\s*[.)]?\s+\S/.test(x)));
      contenus.texte('description', paragraphe(debut < 0 ? utiles : utiles.slice(0, debut)), p);
      if (debut >= 0) {
        contenus.texte('horaire', utiles.slice(debut).join('\n'), p);
        for (const s of semainesDe(utiles.slice(debut).join('\n'))) contenus.semaine(s.numero, s.texte, p);
      }
    }
    const [c] = siennes as [(typeof siennes)[number]];
    // « 2Credits », ou le nombre seul sous « Spring Semester ».
    const credits = nombre(lignes.find((l) => /^\d ?Credits?$|^Credits? \d$/i.test(l))) ?? nombre(/(?:Spring|Fall) Semester\n(\d)\n/.exec(lignes.join('\n'))?.[1]);
    cours.set(code, complet(socle({ universite: 'tohoku-jp', cle: code, code, titreEn: c.titre, faculte: c.ecole, niveau: 'premier-cycle', credits, offres: offresDe(siennes, (x) => ({ session: x.session, anglais: true })), source: copie?.url ?? c.liste.url, consulteLe: c.liste.consulteLe }), contenus));
  }
  // Les cours de japonais, un PDF par niveau : « C320: Pre-Intermediate Comprehensive Japanese Level 3 ».
  for (const { corps, url, consulteLe, cle } of copies.toutes('page/').filter((x) => /level\d_/.test(x.cle))) {
    const texte = (await pagesDe(corps)).map((p) => p.join('\n')).join('\n');
    for (const bloc of texte.split(/(?=^Subject Name Japanese Level$)/m).slice(1)) {
      const m = /^([A-Z]\d{3}\w?)\s*[:：]\s*(.+)$/m.exec(bloc);
      if (!m || cours.has(m[1]!)) continue;
      const partie = (nom: string, fin: string): string => paragraphe((new RegExp(`^(?:${nom})$([\\s\\S]*?)(?=^(?:${fin})|$(?![\\s\\S]))`, 'm').exec(bloc)?.[1] ?? '').split('\n').map((l) => l.trim().replace(/^・ ?/, '- ')).filter(Boolean));
      const FIN = 'Eligibility|Learning Objectives|Learning Content|Class Schedule|Lesson Plan|Textbooks?|Evaluation|Grading|Notes?|Remarks|Preparation';
      const contenus = new Contenus([], 'ja');
      const p = { session: `${/level\d_(\d{4})/.exec(cle)?.[1] ?? '2025'}-3`, source: url, consulteLe };
      contenus.texte('description', partie('Class Goals and Outline', FIN), p, 'en');
      contenus.texte('prealables', partie('Eligibility', FIN), p, 'en');
      contenus.texte('objectifs', partie('Learning Objectives', FIN.replace('Learning Objectives|', '')), p, 'en');
      cours.set(m[1]!, complet(socle({ universite: 'tohoku-jp', cle: m[1]!, code: m[1]!, titreEn: m[2]!.replace(/\s*Level \d.*$/, '').trim(), departement: 'Japanese Language Program', niveau: 'premier-cycle', offres: [{ session: p.session, sections: 1, sectionsEnAnglais: 0 }], source: url, consulteLe }), contenus));
    }
  }
  return [...cours.values()];
}
