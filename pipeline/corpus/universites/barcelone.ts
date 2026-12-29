/** Les quatre écoles de Barcelone (UPC). La FIB, en informatique, a un catalogue pour les étudiants en échange et une fiche par cours. */
import { pagesPdf, type Page } from '../../mvp/partenaires/europe/modele.js';
import { lireMaster } from '../../mvp/partenaires/europe/universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es.js';
import type { Copie, Copies } from '../copies.js';
import { entre, etiquettes, ficheDeCours, lignesDe, nomsDe, rubriques, sansDoublon, sansPhrases } from '../fiche.js';
import { languesDe } from '../langue-europe.js';
import type { Cours, Offre } from '../modele.js';
import { enLigne, nombre } from '../page.js';

const FIB = 'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es';
const ETIQUETTES = etiquettes({
  objectifs: 'Objectives', horaire: 'Contents', prealables: 'Previous capacities', methode: 'Teaching methodology', evaluation: 'Evaluation methodology', manuels: 'Bibliography',
  noms: 'Teachers', rien: 'Weekly hours|Competences|Activities|Web links|Addendum',
});
const HEURES: readonly (readonly [string, string])[] = [['Theory', 'de théorie'], ['Problems', 'd’exercices'], ['Laboratory', 'de laboratoire'], ['Guided learning', 'd’apprentissage guidé'], ['Autonomous learning', 'de travail personnel']];

interface LigneFib { code: string; titre: string; credits: number | null; diplome: string; semestres: string; langues: string; restriction: string; lien: string }
/** Une ligne par cours : nom, sigle, code, crédits, crédits exigés, places de chaque semestre, semestre, langue, restriction. */
export const lignesFib = (html: string): LigneFib[] =>
  [...html.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/g)].flatMap(([, groupe]) => {
    const diplome = enLigne(/<h2>([\s\S]*?)<\/h2>/.exec(groupe!)?.[1] ?? '');
    return [...groupe!.matchAll(/<tr class="[^"]*">([\s\S]*?)<\/tr>/g)].flatMap(([, l]) => {
      const c = [...l!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => enLigne(m[1]!));
      return c.length < 10 ? [] : [{ code: c[1]!, titre: c[0]!, credits: nombre(c[3]), diplome, semestres: c[7]!, langues: c[8]!, restriction: c[9]!, lien: /href="([^"]*)"/.exec(l!)?.[1] ?? '' }];
    });
  });
/** « Q1: Catalan, English / Q2: Catalan » : la langue de chaque semestre. Q1 est l'automne. */
export function offresFib({ semestres, langues }: Pick<LigneFib, 'semestres' | 'langues'>): Offre[] {
  return [...semestres.matchAll(/Q([12])/g)].map(([q, n]) => {
    const dites = languesDe(new RegExp(`${q}:\\s*([^/]*)`).exec(langues)?.[1] ?? langues);
    return { session: n === '1' ? '2026-3' : '2027-1', sections: 1, sectionsEnAnglais: dites.length ? Number(dites.includes('en')) : null };
  });
}
/** Le texte de présentation est sans titre, entre le département et les professeurs. */
export function texteFib(html: string): ReturnType<typeof rubriques> {
  const lignes = lignesDe(entre(html, /<h1/, /<footer/));
  const [departement, profs] = [lignes.indexOf('Department'), lignes.indexOf('Teachers')];
  const parts = rubriques(lignes.slice(Math.max(0, profs)), ETIQUETTES);
  if (departement >= 0) parts.set('description', lignes.slice(departement + 2, profs).filter((l) => !/^(?:Web|Mail)$|^https?:|^\S+@\S+$/.test(l)).join('\n'));
  const objectifs = parts.get('objectifs');
  if (objectifs) parts.set('objectifs', objectifs.split('\n').filter((l) => !/^Related competences:|^Subcompetences:?$/.test(l)).join('\n'));
  const semaine = lignes.slice(lignes.lastIndexOf('Weekly hours'));
  const heures = HEURES.flatMap(([mot, nom]) => { const h = nombre(semaine[semaine.indexOf(mot) + 1]); return semaine.includes(mot) && h ? [`${String(h).replace('.', ',')} h ${nom}`] : []; });
  if (heures.length) parts.set('notes', `Par semaine : ${heures.join(', ')}`);
  return parts;
}

export function lireFib(copies: Copies): Cours[] {
  const catalogue = copies.lire('document/echange.html');
  const fiches = new Map<string, Copie>(copies.toutes('page/').map((c) => [c.url.split('/').at(-1)!, c]));
  const cours: Cours[] = [];
  for (const l of catalogue ? lignesFib(catalogue.corps.toString('utf8')) : []) {
    const c = fiches.get(l.lien.split('/').at(-1)!);
    const html = c?.corps.toString('utf8') ?? '';
    const parts = html ? texteFib(html) : new Map();
    if (l.restriction) parts.set('notes', [parts.get('notes'), l.restriction].filter(Boolean).join('\n'));
    cours.push(ficheDeCours({
      universite: FIB, code: l.code, titreEn: l.titre, departement: l.diplome, credits: l.credits, niveau: /^Master/.test(l.diplome) ? 'cycles-superieurs' : 'premier-cycle',
      langues: languesDe(l.langues), offres: offresFib(l),
      // Le bac en bio-informatique est réservé aux partenaires qui ont une entente dans ce domaine.
      ouvertEchange: !/Bioinformatics/.test(l.diplome),
    }, parts, c ?? { url: l.lien || catalogue!.url, consulteLe: catalogue!.consulteLe }));
    if (c) fiches.delete(l.lien.split('/').at(-1)!);
  }
  // Les fiches que le catalogue d'échange ne cite pas : séminaires et cours sans place cette année.
  for (const [code, c] of fiches) {
    const html = c.corps.toString('utf8');
    const titre = enLigne(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '');
    if (titre) cours.push(ficheDeCours({ universite: FIB, code, titreEn: titre, credits: nombre(/^Credits\n([\d.]+)$/m.exec(lignesDe(entre(html, /<h1/, /<footer/)).join('\n'))?.[1]), niveau: c.url.includes('/masters/') ? 'cycles-superieurs' : 'premier-cycle', ouvertEchange: false }, texteFib(html), c));
  }
  return sansDoublon(cours);
}
/** « - Ada Exemple (ada.exemple@example.org) », sous « Person in charge » et « Others ». */
export const professeursFib = (copies: Copies): string[] => sansPhrases(copies.toutes('page/').flatMap((c) =>
  (rubriques(lignesDe(entre(c.corps.toString('utf8'), /<h1/, /<footer/)), ETIQUETTES).get('noms') ?? '').split('\n').flatMap((l) => (/^-|@/.test(l) ? nomsDe(l.replace(/^-\s*|\s*\(.*$/g, '')) : []))));

// ---------------------------------------------------------------- EEBE, EETAC et ETSETB : des listes, sans fiches
// Les guides de l'UPC sont sous `/content/`, que le robots.txt interdit : ces trois écoles n'ont pas de description.
const EEBE = 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es';
const EETAC = 'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es';
const ETSETB = 'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es';

/** « 820073 CTE COMMUNICATION IN TECHNICAL ENGLISH BACHELOR ENGLISH GUIDE Only for students with B1 level. » */
export const ligneEebe = (ligne: string): { code: string; titre: string; master: boolean; note: string } | null => {
  const m = /^(\d{6}) (\S+) (.+?) (BACHELOR|MASTER) ENGLISH[_ ]GUIDE\s*(.*)$/.exec(ligne.replace(/\s+/g, ' ').trim());
  if (!m) return null;
  const [, titre, dit] = /^(.*?)\s*\(([^()]*places[^()]*)\)$/.exec(m[3]!) ?? [, m[3]!, ''];
  return { code: m[1]!, titre: titre!, master: m[4] === 'MASTER', note: m[5] || dit! };
};
/** Un cours dans les deux listes se donne aux deux semestres. */
export async function lireEebe(copies: Copies): Promise<Cours[]> {
  const parCode = new Map<string, Cours>();
  for (const [cle, session] of [['document/automne.pdf', '2026-3'], ['document/printemps.pdf', '2027-1']] as const) {
    const c = copies.lire(cle);
    for (const l of c ? (await pagesPdf(c as unknown as Page)).flat() : []) {
      const lu = ligneEebe(l);
      if (!lu) continue;
      const offre: Offre = { session, sections: 1, sectionsEnAnglais: 1 };
      const deja = parCode.get(lu.code);
      if (deja) { deja.offres.push(offre); continue; }
      parCode.set(lu.code, ficheDeCours({ universite: EEBE, code: lu.code, titreEn: lu.titre, niveau: lu.master ? 'cycles-superieurs' : 'premier-cycle', langues: ['en'], offres: [offre], ouvertEchange: true }, new Map(lu.note ? [['notes', lu.note]] : []), c!));
    }
  }
  return [...parCode.values()];
}

/** « MECHANICS / 300206 - MEC - Mecànica - 6 ECTS », puis « Fall and Spring (at least one group) » : le semestre des groupes en anglais. */
export function lireEetac(copies: Copies): Cours[] {
  const c = copies.lire('document/anglais.html');
  return sansDoublon([...(c?.corps.toString('utf8') ?? '').matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)].flatMap(([, table]): Cours[] => {
    const diplome = enLigne(/<th[^>]*>([\s\S]*?)<\/th>/.exec(table!)?.[1] ?? '').replace(/\s*\(available only.*$/i, '');
    return [...table!.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, tr]) => {
      const cases = [...tr!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => enLigne(m[1]!));
      const lu = /^(.+?)\s*(\d{5,6})\s*-?\s*(.*)$/.exec(cases[1] ?? '');
      if (!lu) return [];
      const quand = cases[2] ?? '';
      const offres = [/Fall/.test(quand) && '2026-3', /Spring/.test(quand) && '2027-1'].filter((s): s is string => !!s).map((session): Offre => ({ session, sections: 1, sectionsEnAnglais: 1 }));
      const master = /^MASTER/i.test(diplome);
      return [ficheDeCours({
        universite: EETAC, code: lu[2]!, titreEn: lu[1]!.replace(/\s*\([A-Z0-9 -]+\)$/, ''), departement: diplome || null, credits: nombre(/([\d.,]+)\s*ECTS/.exec(lu[3]!)?.[1]?.replace(',', '.')),
        niveau: master ? 'cycles-superieurs' : 'premier-cycle', langues: ['en'], offres,
        // « only students currently enrolled in a master's degree in aeronautics/aerospace engineering […] will be admitted to MAST courses »
        ouvertEchange: !/\bMAST\b/.test(diplome),
      }, new Map(), c!)];
    });
  }));
}

const MASTERS_ETSETB: readonly (readonly [string, string])[] = [
  ['advanced-telecommunication', 'Master in Advanced Telecommunication Technologies'], ['cybersecurity', 'Master in Cybersecurity'], ['semiconductor', 'Master in Semiconductor Engineering and Microelectronic Design'],
];
/** Les masters que la page de l'UPC dit donnés en anglais. */
export const lireEtsetb = (copies: Copies): Cours[] => sansDoublon(copies.toutes('document/').flatMap((c) => {
  const html = c.corps.toString('utf8');
  const { anglais, cours } = lireMaster(html);
  const diplome = MASTERS_ETSETB.find(([m]) => c.url.includes(m))?.[1] ?? null;
  return anglais ? cours.map((x) => ficheDeCours({ universite: ETSETB, code: x.code, titreEn: x.titre, departement: diplome, credits: x.credits, niveau: 'cycles-superieurs', langues: ['en'] }, new Map(), c)) : [];
}));
