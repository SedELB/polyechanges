/** Nagoya University : tous les plans de cours publiés pour 2026 (syllabus.adm.nagoya-u.ac.jp), faculté par faculté. */
import { complet, Contenus } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import type { Cours, Langue, Nature } from '../modele.js';
import { motifsDesNoms } from '../nettoyage.js';
import { enLigne, enTexte, nombre, socle } from '../page.js';

const SITE = 'https://syllabus.adm.nagoya-u.ac.jp';
export const ANNEE = '2026';
export const coursUrl = (fichier: string): string => `${SITE}/data/${ANNEE}/${fichier}.html`;

/** Une ligne de la liste : le lien, puis le titre japonais et le titre anglais, séparés par un retour. */
export const lignesDe = (html: string): { fichier: string; titre: string }[] =>
  [...html.matchAll(/<a href="\.\/(\d\d_\d{4}_[A-Z0-9]+)\.html">([\s\S]*?)<\/a>/g)].map((m) => ({ fichier: m[1]!, titre: m[2]!.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim() }));

/** Les cours en anglais que l'université ouvre à ses étudiants en échange (programme NUPACE), avec un lien vers chaque plan. */
export const NUPACE = 'https://nupace.iee.nagoya-u.ac.jp/en/academic/overview.html';
/** « <G> » : réservé aux cycles supérieurs ; « <J> » : cours de japonais, ou donné en japonais. */
export const coursNupace = (html: string): { fichier: string; reserve: boolean; japonais: boolean }[] =>
  [...html.matchAll(/<a\s[^>]*href="https?:\/\/syllabus\.adm\.nagoya-u\.ac\.jp\/data\/\d{4}\/([^"]+?)\.html"[^>]*>([\s\S]*?)<\/(?:a|font|td)>/g)].map((m) => ({ fichier: m[1]!, reserve: /&lt;\s*G\s*&gt;/.test(m[2]!), japonais: /&lt;\s*J\s*&gt;/.test(m[2]!) }));

export async function telechargerNagoya(): Promise<void> {
  const copies = ouvrirCopies('nagoya-jp');
  const visite = ouvrirVisite(copies, { delaiMs: 1200 });
  const page = async (cle: string, url: string, attendu: string): Promise<string> => (await visite.demander(cle, (f) => f.get(url), (c) => c.includes(attendu))).corps.toString('utf8');
  const accueil = await page('accueil', `${SITE}/affiliation_selection_${ANNEE}.html`, `${ANNEE}_`.slice(0, 4));
  const cours = new Map<string, string>();
  for (const [, faculte] of accueil.matchAll(/\.\/data\/\d{4}\/(\d\d)_\d{4}\.html/g)) {
    const categories = lignesDe(await page(`faculte/${faculte}`, `${SITE}/data/${ANNEE}/${faculte}_${ANNEE}.html`, 'Course'));
    await avancer(`Nagoya listes ${faculte}`, categories, async ({ fichier }) => {
      // Un cours donné à plusieurs groupes a le même titre : son plan n'est lu qu'une fois.
      for (const l of lignesDe(await page(`liste/${fichier}`, coursUrl(fichier), 'Course'))) if (!cours.has(`${fichier} ${l.titre}`)) cours.set(`${fichier} ${l.titre}`, l.fichier);
    });
  }
  const ouverts = new Set(coursNupace(await page('nupace', NUPACE, 'NUPACE')).map((c) => c.fichier));
  const rang = (f: string): number => (ouverts.has(f) ? 0 : /^(09|08|34|39|00_2026_W21|00_2026_W15)/.test(f) ? 1 : 2);
  await avancer('Nagoya plans', [...new Set([...ouverts, ...cours.values()])].sort((a, b) => rang(a) - rang(b)), async (fichier) => {
    await page(`plan/${fichier}`, coursUrl(fichier), 'Course Title');
  });
  copies.fermer();
}

/** Les rubriques d'un plan, « 授業の目的 【日本語】 / Goals of the Course [JPN] » : le nom anglais, la langue annoncée et le texte. */
export function rubriquesDe(html: string): { nom: string; langue: 'ja' | 'en' | null; html: string }[] {
  return html.split('<td class="line_x" colspan="3"></td>').flatMap((r) => {
    const m = /<td (?:class="label_kougi"|style="width:85px[^>]*)>([\s\S]*?)<\/td>\s*<td class="line_y_label"><\/td>\s*<td[^>]*>([\s\S]*)<\/td>\s*<\/tr>/.exec(r);
    if (!m) return [];
    const etiquette = enLigne(m[1]!.replace(/<br\s*\/?>/gi, ' '));
    return [{ nom: etiquette, langue: /【日本語】|JPN/.test(etiquette) ? 'ja' : /【英語】|ENG/.test(etiquette) ? 'en' : null, html: m[2]! } as const];
  });
}
const NATURES: [RegExp, Nature][] = [
  [/Goals of the Course/, 'description'],
  [/Course Content/, 'horaire'],
  [/Objectives of the Course/, 'objectifs'],
  [/Prerequisite/, 'prealables'],
  [/Evaluation Method/, 'evaluation'],
  [/^(?:教科書|参考書)|Textbook|Reference Book/, 'manuels'],
  [/Lecture format|Course style/, 'methode'],
  [/Notice for Students/, 'notes'],
];

/** « Spring Mon 1 », « I Wed 5 », « Ⅲ » : les quarts I et II sont au printemps, III et IV à l'automne. */
export const sessionDe = (t: string): string | null => {
  const automne = /Fall|Autumn|秋|後期|Ⅲ|Ⅳ|\bIII\b|\bIV\b/.test(t);
  const printemps = /Spring|春|前期|Ⅰ|Ⅱ|\bI\b|\bII\b/.test(t);
  return automne ? `${ANNEE}-3` : printemps ? `${ANNEE}-1` : null;
};
const facultes = (accueil: string): Map<string, { ja: string; en: string }> =>
  new Map([...accueil.matchAll(/\.\/data\/\d{4}\/(\d\d)_\d{4}\.html"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => {
    const [ja = '', ...en] = enTexte(m[2]!).split('\n').filter(Boolean);
    return [m[1]!, { ja, en: en.join(' ') }];
  }));

/** « 学部 » : bac ; « 博前 » : première partie du doctorat, l'équivalent de la maîtrise. Sans mention, les écoles de cycles supérieurs ont les numéros 20 et plus. */
export function niveauNagoya(cycle: string, fichier: string): Cours['niveau'] {
  const superieur = /博前|博後|博士|修士|専門職|大学院/.test(cycle);
  if (!superieur && !/学部/.test(cycle)) return Number(fichier.slice(0, 2)) >= 20 ? 'cycles-superieurs' : 'premier-cycle';
  return superieur ? (/学部/.test(cycle) ? 'mixte' : 'cycles-superieurs') : 'premier-cycle';
}
/** « School of Law/Graduate School of Law » : la partie du cycle demandé, ou le nom entier s'il n'y en a pas. */
export function uniteDuCycle(nom: string, superieur: boolean): string {
  const siennes = nom.split('/').filter((n) => /^\s*Graduate/.test(n) === superieur);
  return (siennes.length ? siennes : [nom]).map((n) => n.trim()).join(' / ');
}

export function lireNagoya(copies: Copies): Cours[] {
  const unites = facultes(copies.lire('accueil')?.corps.toString('utf8') ?? '');
  // Les cours de cycles supérieurs ont un autre numéro que leur faculté : c'est la page de la faculté qui mène à eux.
  for (const page of copies.toutes('faculte/')) {
    const unite = unites.get(page.cle.slice(8));
    if (unite) for (const { fichier } of lignesDe(page.corps.toString('utf8'))) if (!unites.has(fichier.slice(0, 2))) unites.set(fichier.slice(0, 2), unite);
  }
  return copies.toutes('plan/').flatMap(({ cle, corps, url, consulteLe }): Cours[] => {
    const rubriques = rubriquesDe(corps.toString('utf8'));
    const de = (nom: RegExp, langue?: 'ja' | 'en'): string => enLigne(rubriques.find((r) => nom.test(r.nom) && (!langue || r.langue === langue))?.html ?? '');
    const code = de(/Registration Code/);
    const [titreOriginal, titreEn] = [de(/Course Title/, 'ja'), de(/Course Title/, 'en')];
    if (!code || !(titreOriginal || titreEn)) return [];
    const cycle = de(/Undergraduate \/ Graduate/);
    const horaire = de(/Term \/ Day/);
    const session = sessionDe(horaire);
    const contenus = new Contenus(motifsDesNoms(rubriques.filter((r) => /Instructor/.test(r.nom) && !/experience|Message/.test(r.nom)).flatMap((r) => enLigne(r.html).split(/[○,、]/))), 'ja');
    const p = { session, source: url, consulteLe };
    contenus.nouveauPlan();
    for (const r of rubriques) {
      const nature = NATURES.find(([motif]) => motif.test(r.nom))?.[1];
      const texte = enTexte(r.html);
      if (!nature || !texte) continue;
      // Une rubrique anglaise est parfois remplie en japonais : la langue vient du texte.
      const langue: Langue | undefined = undefined;
      if (nature === 'horaire') contenus.horaire(texte, p);
      else if (nature === 'evaluation') contenus.evaluationLibre(texte, p);
      else contenus.texte(nature, texte, p, langue);
    }
    const unite = unites.get(cle.slice(5, 7));
    const enseigne = rubriques.filter((r) => /Language Used/i.test(r.nom)).map((r) => enLigne(r.html)).join(' ');
    // « G30 » : les programmes internationaux, donnés en anglais ; leur case « langue » est parfois vide.
    const enAnglais = !/日本語|Japanese/i.test(enseigne) && (/英語|\bEN(?:G|glish)?\b/i.test(enseigne) || (/G30/.test(titreEn) && !/\p{L}/u.test(enseigne)));
    const niveau = niveauNagoya(cycle, cle.slice(5));
    const [nomEn, nomJa] = [unite?.en ? uniteDuCycle(unite.en, niveau === 'cycles-superieurs') : null, unite?.ja || null];
    return [complet(
      socle({
        universite: 'nagoya-jp', cle: cle.slice(5), code, codeAncien: de(/Course Numbering Code/) || null, titreOriginal: titreOriginal || null, titreEn: titreEn || null, faculte: nomEn,
        departement: de(/Department \/ Program/, 'en') || nomEn, departementOriginal: de(/Department \/ Program/, 'ja') || nomJa,
        niveau, type: de(/Required \/ Selected/, 'en') || de(/Course Category/, 'en') || null, credits: nombre(de(/^単位数|Credits/)),
        offres: session ? [{ session, sections: 1, sectionsEnAnglais: enAnglais ? 1 : 0 }] : [], source: url, consulteLe,
      }),
      contenus,
    )];
  });
}
export const professeursNagoya = (copies: Copies): string[] =>
  copies.toutes('plan/').flatMap((c) => rubriquesDe(c.corps.toString('utf8')).filter((r) => /Instructor/.test(r.nom) && !/experience|Message/.test(r.nom)).flatMap((r) => enLigne(r.html).split(/[○,、]/).map((n) => n.trim()).filter(Boolean)));
