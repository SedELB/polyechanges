/** Écoles françaises lues par leurs pages de programme : les cinq de Grenoble INP, l'INSA Toulouse et EURECOM. */
import { lireCredits, lireFiche as lireFicheEurecom } from '../../mvp/partenaires/europe/eurecom-fr.js';
import { lireFiche as lireFicheGrenoble } from '../../mvp/partenaires/europe/grenobleInp.js';
import { lireUe as lireUeAles } from '../../mvp/partenaires/europe/imt-mines-ales-fr.js';
import { lireFiche as lireFicheEmse } from '../../mvp/partenaires/europe/mines-saint-etienne-fr.js';
import { lireMaster as lireMasterSudParis } from '../../mvp/partenaires/europe/telecom-sudparis-fr.js';
import { pagesPdf } from '../../mvp/partenaires/europe/modele.js';
import type { Copie, Copies } from '../copies.js';
import { API_EMSE, miseAJour, unitesEmse } from '../europe-listes.js';
import { entre, etiquettes, ficheDeCours, lignesDe, nomsDe, rubriques, sansDoublon, sansPhrases, type Champ } from '../fiche.js';
import { langueEurope, languesDuPays, titreEnAnglais } from '../langue-europe.js';
import type { Cours, Niveau, Offre } from '../modele.js';
import { enLigne, nombre } from '../page.js';

interface Page extends Copie { html: string }
const pages = (copies: Copies, prefixe = 'page/'): Page[] => copies.toutes(prefixe).map((c) => ({ ...c, html: c.corps.toString('utf8') }));
/** `pageAnglaise` : la version anglaise d'une fiche donne en général un titre anglais, mais pas toujours. */
const titres = (universite: string, titre: string, pageAnglaise = false): Pick<Cours, 'titreEn' | 'titreOriginal'> =>
  langueEurope(titre, 'fr', languesDuPays(universite)) === 'en' || titreEnAnglais(titre, pageAnglaise) ? { titreEn: titre, titreOriginal: null } : { titreEn: null, titreOriginal: titre };

// ---------------------------------------------------------------- Grenoble INP
const ETIQUETTES_GRENOBLE = etiquettes({
  objectifs: 'Goal(s)|Objectif(s)', description: 'Content(s)|Contenu(s)', prealables: 'Prerequisites|Prérequis', evaluation: 'Test|Contrôle des connaissances', manuels: 'Bibliography|Bibliographie',
  noms: 'Responsible(s)|Responsable(s)', rien: 'Informations générales|Contact|Calendar|Calendrier|Additional Information|Informations complémentaires|Version française|English version',
});
const utileGrenoble = (html: string): string => entre(html, /<h1/, /(?:Update|Mise à jour)\s*-\s*\d|<footer/i);
/** Le semestre de chaque filière qui offre le cours : les impairs commencent à l'automne. */
export function semestresGrenoble(html: string): { filieres: string[]; saisons: (1 | 3)[] } {
  const trouves = [...enLigne(html).matchAll(/ - ([^-][^:]{2,120}?) - (?:Semestre?|Semester) (\d{1,2})\b/g)];
  return { filieres: [...new Set(trouves.map((m) => m[1]!.replace(/^.*(?:Curriculum|Fili[èe]re|Program(?:me)?|Engineer student)\s*-?\s*/i, '').trim()))].filter(Boolean), saisons: [...new Set(trouves.map((m): 1 | 3 => (Number(m[2]) % 2 ? 3 : 1)))].sort() };
}
/** Le site garde de vieilles fiches et de vieux programmes à côté des autres : l'année de l'emploi du temps, ou la date du programme qui cite le cours, dit s'il se donne encore. */
const ANNEE_MIN = 2025;
/** Les trois premières années (« 2AM… », « 3MM… ») sont du premier cycle ; Polytech écrit le semestre dans le code. */
const niveauGrenoble = (code: string): Niveau => (/^[123]|^K[A-Z]{3}[56]/.test(code) ? 'premier-cycle' : /^[45]|^W|^K[A-Z]{3}\d/.test(code) ? 'cycles-superieurs' : 'mixte');
interface Programme { semestre: number | null; chemins: ReadonlySet<string> }
/** Les programmes à jour, et les cours que chacun cite. */
const programmesGrenoble = (copies: Copies, anneeMin: number): Programme[] => pages(copies, 'liste/').flatMap((p) => ((miseAJour(p.html) ?? 0) < anneeMin ? [] : [{
  semestre: Number(/semest(?:er|re)-(\d{1,2})/.exec(p.url)?.[1]) || null,
  chemins: new Set([...p.html.matchAll(/href="([^"#]+)/g)].map((m) => m[1]!.split('/').at(-1)!)),
}]));
/**
 * `creditsPublies` : à Polytech, la case « ECTS » porte le poids du cours dans son unité, pas des crédits. `anneeMin` : l'Esisar
 * n'a publié aucune fiche depuis 2022-2023, quand elle a créé ses nouvelles spécialités.
 */
export const lireGrenoble = (universite: string, { creditsPublies = true, anneeMin = ANNEE_MIN } = {}) => (copies: Copies): Cours[] => {
  const programmes = programmesGrenoble(copies, anneeMin);
  const parCode = new Map<string, { f: NonNullable<ReturnType<typeof lireFicheGrenoble>>; c: Page; annee: number }[]>();
  for (const c of pages(copies)) {
    const f = lireFicheGrenoble(c.html);
    if (!f?.titre) continue;
    const cite = programmes.some((p) => p.chemins.has(c.url.split('/').at(-1)!));
    parCode.set(f.code, [...(parCode.get(f.code) ?? []), { f, c, annee: f.annee ?? (cite ? Math.max(anneeMin, ANNEE_MIN + 1) : 0) }]);
  }
  return [...parCode.values()].flatMap((versions): Cours[] => {
    // La version à jour fait foi ; l'autre langue ne sert qu'à donner un titre anglais.
    const [recente, ...autres] = versions.sort((a, b) => b.annee - a.annee || Number(/Course ID/.test(b.c.html)) - Number(/Course ID/.test(a.c.html)));
    if (!recente || recente.annee < anneeMin) return [];
    const { f, c, annee } = recente;
    const { filieres, saisons } = semestresGrenoble(entre(c.html, /(?:Calendar|Calendrier)\s*<\/h2>/, /<\/div>/));
    const cites = programmes.filter((p) => p.semestre && p.chemins.has(c.url.split('/').at(-1)!)).map((p): 1 | 3 => (p.semestre! % 2 ? 3 : 1));
    const parts = rubriques(lignesDe(utileGrenoble(c.html)), ETIQUETTES_GRENOBLE);
    if (f.heures) parts.set('notes', `Volume horaire : ${f.heures}`);
    const offres = (saisons.length ? saisons : [...new Set(cites)].sort()).map((s): Offre => ({ session: s === 3 ? `${annee}-3` : `${annee + 1}-1`, sections: 1, sectionsEnAnglais: f.langues.length ? Number(f.langues.includes('en')) : null }));
    const nom = titres(universite, f.titre, /Course ID/.test(c.html));
    const anglais = nom.titreEn ?? autres.map((a) => titres(universite, a.f.titre, /Course ID/.test(a.c.html)).titreEn).find(Boolean) ?? null;
    return [ficheDeCours({ universite, code: f.code, titreEn: anglais, titreOriginal: nom.titreOriginal, departement: filieres[0] ?? null, credits: creditsPublies ? f.credits : null, niveau: niveauGrenoble(f.code), langues: f.langues, offres }, parts, c, 'fr')];
  });
};
export const professeursGrenoble = (copies: Copies): string[] => sansPhrases(pages(copies).flatMap((c) => {
  const lignes = lignesDe(utileGrenoble(c.html));
  return [rubriques(lignes, ETIQUETTES_GRENOBLE).get('noms'), ...lignes.map((l) => /^Contacts?\s*:?\s+(.+)$/.exec(l)?.[1])].flatMap((t) => nomsDe(t));
}));

// ---------------------------------------------------------------- INSA Toulouse
const INSA = 'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr';
const ETIQUETTES_INSA = etiquettes({ description: 'Description', objectifs: 'Objectifs', prealables: 'Pré-requis|Pré-requis nécessaires', evaluation: 'Évaluation', rien: 'En bref|Infos pratiques' });
/** Le nom d'une filière, dans l'adresse de sa page : le titre de la page est en capitales, sans accents. */
const FILIERES: Readonly<Record<string, string>> = {
  'automatique-electronique': 'Automatique et électronique', 'genie-biologique': 'Génie biologique', 'genie-civil': 'Génie civil', 'genie-des-procedes-et-environnement': 'Génie des procédés et environnement',
  'genie-mecanique': 'Génie mécanique', 'genie-physique': 'Génie physique', 'informatique-et-reseaux': 'Informatique et réseaux', 'mathematiques-appliquees': 'Mathématiques appliquées',
};
export function filiereInsa(url: string): string | null {
  if (/annees-1-2-et-3/.test(url)) return 'Années 1 à 3';
  const [, nom, apprentissage] = /ingenieur-specialite-(.+?)(-par-apprentissage)?\/?$/.exec(url) ?? [];
  return nom ? `${FILIERES[nom] ?? nom.replace(/-/g, ' ')}${apprentissage ? ' (apprentissage)' : ''}` : null;
}
/** L'école ne publie aucun code : la fin de l'adresse en tient lieu, comme sur le site. La même fiche sert à plusieurs filières, sous des adresses différentes. */
export function lireInsa(copies: Copies): Cours[] {
  const programmes = pages(copies, 'liste/').flatMap((p) => {
    const nom = filiereInsa(p.url);
    return nom ? [{ nom, bac: /annees-1-2-et-3/.test(p.url), html: p.html }] : [];
  });
  const vues = new Set<string>();
  return pages(copies).flatMap((c) => {
    const chemin = new URL(c.url).pathname;
    const dans = programmes.filter((p) => p.html.includes(chemin));
    const titre = enLigne(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(c.html)?.[1] ?? '');
    if (!dans.length || !titre) return [];
    const utile = entre(c.html, /<h3[^>]*>\s*Description/, /<footer|135 avenue de Rangueil/);
    const lignes = lignesDe(utile);
    const parts = rubriques(lignes, ETIQUETTES_INSA);
    // « L'évaluation est réalisée en continu… » : la même phrase sur toutes les fiches ne dit rien du cours.
    if (/^L.évaluation des acquis d.apprentissage est réalisée en continu/.test(parts.get('evaluation') ?? '')) parts.delete('evaluation');
    const cle = `${titre}|${parts.get('description') ?? ''}|${parts.get('objectifs') ?? ''}`.toLowerCase();
    if (vues.has(cle)) return [];
    vues.add(cle);
    const texte = lignes.join('\n');
    const heures = nombre(/Nombre d.heures\s*:\s*([\d.]+)/.exec(texte)?.[1]);
    if (heures) parts.set('notes', `Volume horaire : ${String(heures).replace('.', ',')} heures`);
    const bac = dans.some((p) => p.bac), specialite = dans.find((p) => !p.bac);
    return [ficheDeCours({ universite: INSA, code: chemin.split('/').filter(Boolean).at(-1)!, ...titres(INSA, titre), departement: (specialite ?? dans[0]!).nom, credits: nombre(/Crédits ECTS\s*:\s*([\d.]+)/.exec(texte)?.[1]), niveau: bac && specialite ? 'mixte' : bac ? 'premier-cycle' : 'cycles-superieurs', langues: ['fr'] }, parts, c, 'fr')];
  });
}

// ---------------------------------------------------------------- EURECOM
const EURECOM = 'eurecom-fr';
const champ = (html: string, nom: string): string => new RegExp(`field--name-field-${nom}\\b[^>]*>([\\s\\S]*?)(?=<div class="field field--name|<footer|<h2)`).exec(html)?.[1] ?? '';
/** Une rubrique, sans son propre titre, que certaines fiches écrivent deux fois. */
const rubriqueEurecom = (html: string, nom: string): string => {
  const lignes = lignesDe(champ(html, nom));
  const debut = lignes.findIndex((l) => !/^(?:abstract|description|requirements?|prerequisites?|bibliography)\s*:?$/i.test(l));
  return debut < 0 ? '' : lignes.slice(debut).join('\n');
};
/** Le code et la session sont dans la fiche et son adresse : « …/course/bigsec-2025fall ». */
export function lireEurecom(copies: Copies): Cours[] {
  const vus = new Set<string>();
  // Le cursus de 6 à 12 mois des étudiants en échange est le seul à donner des crédits.
  const echange = lireCredits(copies.toutes('liste/').find((c) => c.url.endsWith('/cursus-6-12-month'))?.corps.toString('utf8') ?? '');
  // La fiche la plus récente d'abord : un même cours en a une par année.
  return pages(copies).sort((a, b) => (/-(\d{4})/.exec(b.url)?.[1] ?? '').localeCompare(/-(\d{4})/.exec(a.url)?.[1] ?? '')).flatMap((c) => {
    const f = lireFicheEurecom(c.html);
    if (!f || vus.has(f.code)) return [];
    vus.add(f.code);
    const [, annee, saison] = /-(\d{4})(fall|spring)$/.exec(c.url) ?? [];
    const offres: Offre[] = annee ? [{ session: `${annee}-${saison === 'fall' ? 3 : 1}`, sections: 1, sectionsEnAnglais: 1 }] : [];
    const parts = new Map([
      ['description', rubriqueEurecom(c.html, 'abstract')],
      ['horaire', rubriqueEurecom(c.html, 'description')],
      ['prealables', rubriqueEurecom(c.html, 'requirements')],
      ['manuels', rubriqueEurecom(c.html, 'bibliography')],
      ['notes', f.heures ? `Volume horaire : ${f.heures.replace(/^(?:nb\.? ?hours|number of hours)\s*:\s*/i, '')}` : ''],
    ] as const);
    return [ficheDeCours({ universite: EURECOM, code: f.code, titreEn: f.titre, credits: echange.get(f.code) ?? null, niveau: 'cycles-superieurs', langues: ['en'], offres, ...(echange.has(f.code) ? { ouvertEchange: true } : {}) }, parts, c)];
  });
}
/** « EXEMPLE Ada » : le nom d'abord. */
export const professeursEurecom = (copies: Copies): string[] =>
  pages(copies).flatMap((c) => lignesDe(champ(c.html, 'auteur-eurecom')).flatMap((l) => nomsDe(l).map((n) => { const [nom, ...prenoms] = n.split(' '); return `${prenoms.join(' ')} ${nom}`; })));

// ---------------------------------------------------------------- ENSEEIHT
const N7 = 'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr';
const ETIQUETTES_N7 = etiquettes({
  description: 'Description', objectifs: 'Objectives', prealables: 'Pre-requisites|Necessary pre-requisites', evaluation: 'Assessment', manuels: 'Bibliography', horaire: 'List of courses',
  rien: 'ECTS|Component|Semester|In brief|Additional information|Download|Useful info|Contacts?|Certifications|Course parts|Hour distribution|Teaching hours|Targeted skills',
});
const DEPARTEMENTS_N7: readonly (readonly [RegExp, string])[] = [
  [/electronique-et-genie-electrique/, 'Électronique et génie électrique'], [/informatique-et-telecommunications/, 'Informatique et télécommunications'], [/mecanique-et-genie-hydraulique/, 'Mécanique et génie hydraulique'],
];
/**
 * Une unité (« N5EE03 ») porte les crédits ; ses matières (« N5EE03A »), les descriptions. Un étudiant en échange suit
 * l'unité entière : ses matières font donc son plan de cours.
 */
export function lireN7(copies: Copies): Cours[] {
  const lues = pages(copies).flatMap((c) => {
    const code = /-([A-Z0-9]{6,10})\.html$/.exec(c.url)?.[1];
    const titre = enLigne(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(c.html)?.[1] ?? '');
    const lignes = lignesDe(entre(c.html, /<div class="ametys-main-content/, /<footer/)).filter((l) => !/^(?:Read (?:more|less)|Download|-)$/.test(l));
    // « Semestre 7 - Energy (NRJ) », « Elément à choix » : des regroupements, pas des cours.
    return code && titre && !/^(?:Semestre?|Semester) \d|^[EÉ]l[ée]ments? à choix/i.test(titre) ? [{ c, code, titre, lignes, parts: rubriques(lignes, ETIQUETTES_N7), dossier: c.url.replace(/\.html$/, '/') }] : [];
  });
  return sansDoublon(lues.map(({ c, code, titre, lignes, parts, dossier }): Cours => {
    const matieres = lues.filter((m) => m.c.url.startsWith(dossier) && !m.c.url.slice(dossier.length).includes('/'));
    if (matieres.length) parts.set('horaire', matieres.map((m) => [m.titre, m.parts.get('description') || m.parts.get('objectifs')].filter(Boolean).join('\n')).join('\n\n'));
    const texte = lignes.join('\n');
    const semestre = /^Semester\n(Automne|Printemps|Autumn|Spring)/m.exec(texte)?.[1] ?? (/^N[579]/.test(code) ? 'Automne' : /^N(?:6|8|10)/.test(code) ? 'Printemps' : null);
    const credits = nombre(/^ECTS\n([\d.,]+) credits?/m.exec(texte)?.[1]?.replace(',', '.'));
    return ficheDeCours({
      universite: N7, code, ...titres(N7, titre, true), departement: DEPARTEMENTS_N7.find(([m]) => m.test(c.url))?.[1] ?? null, credits,
      niveau: /^N[56]/.test(code) ? 'premier-cycle' : /^N(?:[789]|10)/.test(code) ? 'cycles-superieurs' : 'mixte', langues: ['fr'],
      offres: semestre ? [{ session: /^Aut/.test(semestre) ? '2026-3' : '2027-1', sections: 1, sectionsEnAnglais: 0 }] : [],
      // « The students should attend all the courses of the U.Es » : une matière seule ne donne pas de crédits.
      ouvertEchange: credits !== null,
    }, parts, c);
  }));
}

// ---------------------------------------------------------------- IMT Mines Alès : un syllabus en PDF par unité d'enseignement
/** Les semestres impairs sont ceux d'automne ; les syllabus sont ceux de 2025-2026. */
export async function lireAles(copies: Copies): Promise<Cours[]> {
  const cours: Cours[] = [];
  for (const c of copies.toutes('page/')) {
    const ue = c.corps.subarray(0, 4).toString() === '%PDF' ? lireUeAles(await pagesPdf(c as never)) : null;
    if (!ue) continue;
    const offres: Offre[] = [{ session: ue.semestre % 2 ? '2025-3' : '2026-1', sections: 1, sectionsEnAnglais: null }];
    cours.push(ficheDeCours(
      { universite: 'imt-mines-ales-fr', code: ue.code, titreOriginal: ue.titre, credits: ue.credits, niveau: ue.semestre >= 7 ? 'cycles-superieurs' : 'premier-cycle', langues: ['fr'], offres },
      new Map([['description', ue.description], ['horaire', ue.plan], ['notes', ue.heures && `Volume horaire : ${ue.heures}`]].filter((x): x is [Champ, string] => !!x[1])), c, 'fr',
    ));
  }
  return sansDoublon(cours);
}

// ---------------------------------------------------------------- Télécom SudParis : les tableaux des Masters of Science
const MASTERS_SUDPARIS: Record<string, string> = {
  'computer-science-for-networks': 'Computer Science for Networks (M.Sc.)', 'data-analysis-pattern-classification': 'Data Analysis and Pattern Classification (M.Sc.)', 'electrical-and-optical-engineering': 'Electrical and Optical Engineering (M.Sc.)',
};
export const lireSudParis = (copies: Copies): Cours[] =>
  sansDoublon(pages(copies, 'document/').flatMap((p) => {
    const departement = MASTERS_SUDPARIS[/master-of-science-([a-z-]+)/.exec(p.url)?.[1] ?? ''];
    return lireMasterSudParis(p.html, /^$/).map((c) => ficheDeCours({ universite: 'telecom-sudparis-fr', code: c.code, titreEn: c.titre, departement, credits: c.credits, niveau: 'cycles-superieurs', langues: c.langues }, new Map(), p));
  }));

// ---------------------------------------------------------------- Mines Saint-Étienne : le menu de chaque cycle d'ingénieur, puis une fiche par unité
export function lireEmse(copies: Copies): Cours[] {
  const universite = 'mines-saint-etienne-fr';
  return sansDoublon(pages(copies, 'liste/').flatMap((menu) =>
    unitesEmse(menu.html).map((u) => {
      const page = copies.lire(`page/${API_EMSE}/modules/${u.id}?lang=en`);
      const f = page && lireFicheEmse(page.corps.toString('utf8'));
      const code = u.code || `${u.cycle}-${u.id}`;
      return ficheDeCours(
        // Les semestres 5 et 6 sont la première des trois années d'ingénieur.
        { universite, cle: code, code, ...titres(universite, f?.titre ?? u.nom, true), departement: u.groupe, credits: f?.credits ?? null, niveau: /\bS[56]\b/.test(`${code} ${u.groupe}`) ? 'premier-cycle' : 'cycles-superieurs', langues: f?.langues ?? ['fr'] },
        new Map([['description', f?.description], ['horaire', f?.plan], ['notes', f?.heures && `Volume horaire : ${f.heures}`]].filter((x): x is [Champ, string] => !!x[1])),
        { url: `https://syllabus.emse.fr/cycle/${u.cycle}`, consulteLe: page?.consulteLe ?? menu.consulteLe }, 'fr',
      );
    }),
  ));
}
/** « NOM Prénom » : la fiche l'écrit parfois dans l'autre sens. */
export const professeursEmse = (copies: Copies): string[] =>
  pages(copies).flatMap((p) => [...p.html.matchAll(/"displayName":"((?:[^"\\]|\\.)+)"/g)].flatMap((m) => {
    const nom = JSON.parse(`"${m[1]}"`) as string;
    return nomsDe(nom).length ? [nom, nom.replace(/^(.+?) (\S+)$/, '$2 $1')] : [];
  }));
