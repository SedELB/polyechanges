/** Où lire les catalogues européens qui se suivent depuis une liste : une adresse de liste, puis une page par cours. */
import type { Extraire, Sources } from './documents.js';
import * as espagne from './universites/espagne.js';

const decoder = (u: string): string => u.replaceAll('&amp;', '&');
/** Les adresses d'un plan de site qui répondent au motif. */
export const duPlan = (motif: RegExp) => (corps: string): string[] => [...corps.matchAll(/<loc>\s*([^<\s]+)/g)].map((m) => decoder(m[1]!)).filter((u) => motif.test(u));

/** Les liens d'une page qui répondent au motif, sans l'ancre. */
export const liens = (motif: RegExp): Extraire => (corps, url) => {
  const trouves = new Set<string>();
  for (const m of corps.matchAll(/href=["']([^"'#]+)/g)) {
    const cible = URL.canParse(decoder(m[1]!), url) ? new URL(decoder(m[1]!), url).href : '';
    if (motif.test(cible)) trouves.add(cible);
  }
  return [...trouves];
};

/** Synapses, le registre de quatre écoles françaises : la page de l'année donne les diplômes, chacun ses unités d'enseignement. */
const synapses = (site: string): Sources => ({
  delaiMs: 1000,
  listes: [{ url: `${site}/catalogue/2026-2027`, extraire: liens(/\/catalogue\/2026-2027\/diplome\/\d+/), puis: [(c, u) => liens(/\/catalogue\/2026-2027\/ue\/\d+/)(c, u).map((x) => x.replace(/\?.*$/, ''))] }],
});

/** Les cinq écoles de Grenoble INP partagent un même site : la page de chaque semestre donne ses cours, dont l'adresse finit par le code (« 4pmfcry5 »). */
const COURS_GRENOBLE = /\/[^/?]+-(?:[1-6][a-z]{2}[a-z\d]+|k[a-z]{3}\d[a-z]\d+)(?:-\d)?$/;
/** « Update - 15/07/2026 » au pied d'une page ; `null` si elle ne le dit pas. */
export const miseAJour = (html: string): number | null => Number(/(?:Update|Mise à jour)\s*-\s*\d{2}\/\d{2}\/(\d{4})/i.exec(html.replace(/<[^>]*>/g, ' '))?.[1]) || null;
/** `programmes` : les pages de semestre à suivre. `depuis` : seulement celles mises à jour cette année-là ou après, là où le site garde aussi les programmes d'il y a dix ans. */
const grenoble = (ecole: string, programmes = /\/(?:studies|academics|formations?)\/[^/]*semesters?-/, depuis = 0): Sources => ({
  delaiMs: 2500,
  listes: [{ url: `https://${ecole}.grenoble-inp.fr/sitemap.xml`, extraire: duPlan(programmes), puis: [(t, url) => ((miseAJour(t) ?? 0) >= depuis ? liens(COURS_GRENOBLE)(t, url) : [])] }],
});
/** L'ENSEEIHT : la page d'un diplôme donne toutes ses unités et leurs matières, la même sous plusieurs parcours ; une page par code suffit. */
const N7 = 'https://formations.enseeiht.fr/enseeiht/en/index/diplome-d-ingenieur-FI/ingenieur-enseeiht-';
export const matieresN7: Extraire = (corps, url) => {
  const vues = new Map<string, string>();
  for (const l of liens(/\/[^/]+-[A-Z0-9]{6,10}\.html$/)(corps, url)) {
    const code = /-([A-Z0-9]{6,10})\.html$/.exec(l)![1]!;
    if (l.startsWith(url.replace(/\.html$/, '/')) && !vues.has(code)) vues.set(code, l);
  }
  return [...vues.values()];
};
/** Mines Saint-Étienne : le menu d'un cycle d'ingénieur, en JSON, donne toutes ses unités. */
interface NoeudEmse { id: number; type: string; code: string | null; nom: string; parent: number | null; cycle: string }
export const API_EMSE = 'https://syllabus.emse.fr/back/api';
/** Les unités du menu d'un cycle, avec le nom de leur groupe. */
export function unitesEmse(json: string): (NoeudEmse & { groupe: string | null })[] {
  const noeuds = Object.entries(JSON.parse(json) as Record<string, NoeudEmse>).filter(([, n]) => typeof n.type === 'string').map(([id, n]) => ({ ...n, id: Number(id) }));
  const parId = new Map(noeuds.map((n) => [n.id, n]));
  return noeuds.filter((n) => n.type === 'up' && n.nom).map((n) => ({ ...n, groupe: parId.get(n.parent ?? -1)?.nom ?? null }));
}
export const fichesEmse = (json: string): string[] => unitesEmse(json).map((u) => `${API_EMSE}/modules/${u.id}?lang=en`);
const guidesUpm = (lire: (html: string, diplome: string) => espagne.LigneUpm[]): Extraire => (corps) => lire(corps, '').flatMap((l) => (l.guide ? [l.guide] : []));
const DARMSTADT = 'https://www.informatik.tu-darmstadt.de/media/informatik/fb20_studium/formulare_und_dokumente/ordnungen';
const CLAUSTHAL = 'https://www.studiengaenge.tu-clausthal.de/fileadmin/Sites/Studiengaenge/Documents/Studiengaenge/Modulhandbuecher';
const WROCLAW = 'https://wit.pwr.edu.pl/d';
/** Bologne : la recherche du catalogue par langue et par domaine, cent résultats à la page. */
const BOLOGNE = 'https://www.unibo.it/en/study/course-units-transferable-skills-moocs/course-unit-catalogue';
const pageBologne = (domaine: number, page: number): string =>
  `${BOLOGNE}?pagenumber=${page}&pagesize=100&order=asc&sort=title&codiceAmbito=${domaine}&search=True&annoAccademico=2026&linguaInsegnamento=english`;
export const pagesBologne = (domaine: number): Extraire => (corps) =>
  Array.from({ length: Math.ceil((Number(/<div class="result">\s*Results\s+(\d+)/.exec(corps)?.[1]) || 0) / 100) }, (_, i) => pageBologne(domaine, i + 1));
/** Le même cours revient pour chaque diplôme et chaque campus : une seule fiche par code et par page de résultats. */
export const fichesBologne: Extraire = (corps) => {
  const vues = new Map<string, string>();
  for (const [, url, code] of corps.matchAll(/<span class="teachingname">\s*<a href="([^"]+\/course-unit\/\d{4}\/\d+)"[^>]*>\s*([A-Z\d]+) - /g)) if (!vues.has(code!)) vues.set(code!, url!);
  return [...vues.values()];
};
const FIB = 'https://www.fib.upc.edu/en/bachelors/bachelor-degree-informatics-engineering/curriculum/syllabus';
const EURECOM = 'https://www.eurecom.fr/en';

const KTH = 'https://www.kth.se/student/kurser';
/** Les pages de KTH portent leurs données dans un magasin encodé. */
export function magasinKth<T>(corps: string): T | null {
  const m = /__compressedApplicationStore__\s*=\s*"([^"]*)"/.exec(corps);
  return m ? (JSON.parse(decodeURIComponent(m[1]!)) as T) : null;
}

const LIEGE = 'https://www.programmes.uliege.be/cocoon/20262027/en';
const TURIN = 'https://www.polito.it/en/education';
const VILNIUS = 'https://vilniustech.lt/en/international-students/exchange-students/semester-year-exchange-studies-at-vilnius-tech';
const LTH = 'https://api.lth.lu.se/lot';
const CHALMERS = 'https://www.chalmers.se';
/** Vingt cours de 2026-2027 à partir du rang donné ; la fiche de chacun dit s'il est ouvert aux étudiants en échange. */
const listeChalmers = (from: number): string =>
  `${CHALMERS}/api/list/?variables=${encodeURIComponent(JSON.stringify({ filter: { _and: [{ _and: [{}, { acYear: { _eq: '2026/2027' } }] }, { _or: [] }, { metadata: { noIndex: { _neq: 'true' } } }] }, sort: [], from, indexes: 'PewCourses', language: 'en', context: 'Kurser' }))}`;
const TUM = 'https://api.srv.nat.tum.de/api/v1/mhb/module';
const CVUT = 'https://bilakniha.cvut.cz/en';

/** La ligne d'un cours de Prague : code, titre et lien, professeur, département, langue, évaluation, crédits, heures, semestre. */
export const lignesCvut = (html: string): { cellules: string[]; lien: string }[] =>
  [...html.matchAll(/<tr class="(?:even|odd)">([\s\S]*?)<\/tr>/g)].flatMap((l) => {
    const cellules = [...l[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]!);
    const lien = /href="(predmet\d+\.html)"/.exec(cellules[1] ?? '')?.[1];
    return lien ? [{ cellules, lien: `${CVUT}/${lien}` }] : [];
  });

export const LISTES_EUROPE: Record<string, Sources> = {
  'grenoble-inp-ecole-nationale-superieure-d-informatique-et-de-mathematiques-appliquees-ensimag-fr': grenoble('ensimag'),
  'grenoble-inp-ecole-d-ingenieurs-de-la-physique-electronique-materiaux-phelma-fr': grenoble('phelma', undefined, 2025),
  'grenoble-inp-ecole-d-ingenieurs-de-la-conception-de-produits-et-de-services-de-la-gestion-de-production-a-la-logistique-genie-industriel-fr': grenoble('genie-industriel'),
  'grenoble-inp-ecole-d-ingenieurs-des-systemes-avances-et-des-reseaux-esisar-fr': grenoble('esisar', /\/(?:academics\/[^/]*semester-|formation\/[^/]*semestre-)/),
  'grenoble-inp-polytech-grenoble-fr': grenoble('polytech'),
  // Le plan du site garde aussi de vieilles fiches et les semestres faits à l'étranger : seules les pages de programme disent ce qui se donne.
  'institut-national-des-sciences-appliquees-de-toulouse-groupe-des-insa-fr': {
    delaiMs: 1200,
    listes: [{ url: 'https://www.insa-toulouse.fr/formation-sitemap.xml', extraire: duPlan(/toulouse\.fr\/formation\/ingenieur-/), puis: [liens(/\/unite_denseignement\/[^/]+\/$/)] }],
  },
  // Un PDF par spécialité ou par diplôme : la version anglaise des options, et l'année la plus récente.
  'ecole-centrale-nantes-fr': {
    delaiMs: 2500,
    complet: (c) => /%%EOF\s*$/.test(c),
    listes: [{ url: 'https://www.ec-nantes.fr/sitemap.xml', extraire: (t) => duPlan(/\/syllabus-/)(t).filter((u) => !/-fr$|202[1-4]-2[2-5]|syllabus-gp-/.test(u)) }],
  },
  'universitat-politecnica-de-valencia-es': { documents: { 'liste.pdf': 'https://www.upv.es/entidades/sint/wp-content/uploads/2026/09/Course-Offer-in-English-2026-2027-Actualizada.pdf' } },
  'inp-toulouse-ecole-nationale-superieure-d-electrotechnique-d-electronique-d-informatique-d-hydraulique-et-des-telecommunications-enseeiht-fr': {
    delaiMs: 1500,
    listes: [
      'electronique-et-genie-electrique-M34HIZ9G/ingenieur-enseeiht-electronique-et-genie-electrique-M34HIZJJ',
      'informatique-et-telecommunications-M34Z6WPP/ingenieur-enseeiht-informatique-et-telecommunications-M34Z6WXB',
      'mecanique-et-genie-hydraulique-M297JNHF/ingenieur-enseeiht-mecanique-et-genie-hydraulique-etudiants-M297JNPP',
    ].map((d) => ({ url: `${N7}${d}.html`, extraire: matieresN7 })),
  },
  'universitat-politecnica-de-catalunya-facultat-d-informatica-de-barcelona-fib-es': {
    delaiMs: 1500,
    documents: { 'echange.html': 'https://mobility.fib.upc.edu/course_catalogue/' },
    listes: [{ url: FIB, extraire: liens(/\/en\/(?:bachelors|masters)\/[^/]+\/curriculum\/syllabus$/), puis: [liens(/\/en\/(?:bachelors|masters)\/[^/]+\/curriculum\/syllabus\/[^/?]+$/)] }],
  },
  'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-barcelona-est-eebe-es': {
    documents: { 'automne.pdf': 'https://eebe.upc.edu/ca/mobilitat/incoming/documentacio/en_academic-offer-autumn.pdf', 'printemps.pdf': 'https://eebe.upc.edu/ca/mobilitat/incoming/documentacio/courses-english_spring-semester.pdf' },
  },
  'universitat-politecnica-de-catalunya-escola-d-enginyeria-de-telecomunicacio-i-aeroespacial-de-castelldefels-eetac-es': { documents: { 'anglais.html': 'https://eetac.upc.edu/en/mobility/incoming/teaching-language' } },
  'universitat-politecnica-de-catalunya-escola-tecnica-superior-d-enginyeria-de-telecomunicacio-de-barcelona-etsetb-es': {
    documents: Object.fromEntries(['advanced-telecommunication-technologies', 'cybersecurity', 'semiconductor-engineering-and-microelectronic-design'].map((m) => [`${m}.html`, `https://www.upc.edu/en/masters/${m}`])),
  },
  // Ingénierie, sciences, statistique, économie et gestion.
  'universita-di-bologna-it': { delaiMs: 900, listes: [4, 9, 14, 1].map((d) => ({ url: pageBologne(d, 1), extraire: pagesBologne(d), puis: [fichesBologne] })) },
  'universidad-de-sevilla-es': { documents: {
    'liste.pdf': 'https://etsi.us.es/sites/default/files/2026-03/listado-asignaturas-en-ingles_2026-27jjmf20260311.pdf', 'programmes.html': 'https://etsi.us.es/en/utils/docencia/consultas_academicas/programas_asignaturas.php?idioma=en',
  } },
  'telecom-sudparis-fr': { documents: Object.fromEntries(['computer-science-for-networks', 'data-analysis-pattern-classification', 'electrical-and-optical-engineering'].map((m) => [`${m}.html`, `https://www.telecom-sudparis.eu/en/formation/master-of-science-${m}/`])) },
  'mines-saint-etienne-fr': { listes: ['ISMIN', 'ICM'].map((c) => ({ url: `https://syllabus.emse.fr/back/api/menuitems/${c}?lang=en&nav=true`, extraire: fichesEmse })) },
  // Un syllabus en PDF par unité d'enseignement, sur la page de chaque programme d'ingénieur.
  'imt-mines-ales-fr': {
    listes: ['programme-formation-dingenieur-generaliste', 'formations/ingenieur-de-specialite-par-apprentissage/ingenieur-informatique-et-reseaux']
      .map((p) => ({ url: `https://www.imt-mines-ales.fr/${p}`, liens: /\/sites\/default\/files\/media\/[^/]+\/(?!Brochure)[^/]+\.pdf$/i })),
  },
  // Le guide complet d'un programme, en PDF.
  'karlsruher-institut-fur-technologie-de': { documents: { 'informatique.pdf': 'https://www.informatik.kit.edu/downloads/stud/88-979-H-2025_v1_2026-09-09_en.pdf' } },
  'technische-universitat-darmstadt-de': {
    documents: { 'informatique.pdf': `${DARMSTADT}/ordnungen_cs/pruefungsordnungen_cs_2023/2023_05_11_MHB_MSC_CS.en.pdf`, 'intelligence-artificielle.pdf': `${DARMSTADT}/ordnungen_aiml/pruefungsordnung_aim_2023/modulhandbuch_m_sc_artificial_intelligence_and_machine_learning_po_2023.en.pdf` },
  },
  'technische-universitat-clausthal-de': { documents: { 'informatique.pdf': `${CLAUSTHAL}/Neu_in_2021-22/MHB_Informatik_M.Sc._2020_16_12_2021.pdf`, 'fabrication.pdf': `${CLAUSTHAL}/Neu_in_2024-25/MHB_MSc_IM_2022_15_01_2025.pdf` } },
  'technische-universitat-dresden-de': { documents: { 'modelisation.pdf': 'https://tu-dresden.de/ing/informatik/ressourcen/dateien/cms/ordnungen-1/ModuleDescriptions_EN.pdf' } },
  'centralesupelec-fr': { documents: Object.fromEntries(['1A', '2A', '3A'].map((a) => [`metz-${a}.pdf`, `https://spe-info.metz.centralesupelec.fr/pdfs/catalog-info-${a}-en.pdf`])) },
  'wroclaw-university-of-science-and-technology-pl': {
    documents: {
      'informatique-1.pdf': `${WROCLAW}/sGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFpOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5VVVdbOA/kpr_ist_si_en_24.pdf`,
      'informatique-2.pdf': `${WROCLAW}/PGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFVOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5aXVVfOA/kpr_ist_eng_sm_24.pdf`,
      'genie-informatique.pdf': `${WROCLAW}/FGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFVOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5aXVVROA/kpr_ite_eng_sm_24.pdf`,
    },
  },
  'universidad-de-malaga-es': { documents: { 'guide.pdf': 'https://www.uma.es/media/files/ETSII_ErasmusGuide_2026-27.pdf' } },
  'universidad-pontificia-comillas-madrid-icai-school-of-engineering-es': { documents: { 'offre.html': espagne.LISTE_ICAI } },
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-de-telecomunicacion-etsit-es': {
    listes: ['bachelor-of-engineering-in-telecommunication-technologies-and-services', 'master-in-telecommunication-engineering', 'master-of-science-in-signal-theory-and-communications', 'master-of-science-in-biomedical-engineering', 'master-of-science-in-neurotechnology', 'master-of-science-in-photovoltaic-solar-energy']
      .map((d) => ({ url: `${espagne.BASE_ETSIT}/${d}.html`, extraire: guidesUpm(espagne.lignesEtsit) })),
  },
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-industriales-etsii-es': { listes: [{ url: espagne.LISTE_ETSII, extraire: guidesUpm(espagne.lignesEtsii) }] },
  'universidad-politecnica-de-madrid-escuela-tecnica-superior-de-ingenieros-informaticos-etsiinf-es': { listes: [{ url: espagne.LISTE_ETSIINF, extraire: guidesUpm(espagne.lignesEtsiinf) }] },
  'eurecom-fr': {
    delaiMs: 2500,
    listes: [{ url: `${EURECOM}/teaching`, extraire: liens(/\/en\/teaching\/[^?]*(?:track|course|master|curricul)/), puis: [liens(/\/en\/course\/[^/?]+$/)] },
      { url: `${EURECOM}/teaching/engineering-studies-exchange-students/cursus-6-12-month/cursus-6-12-month`, extraire: liens(/\/en\/course\/[^/?]+$/) }],
  },
  'ecole-polytechnique-federale-epf-lausanne-ch': { delaiMs: 1000, listes: [{ url: 'https://edu.epfl.ch/sitemap.xml', extraire: duPlan(/\/coursebook\/en\//) }] },
  'technische-universitat-munchen-tum-de': {
    delaiMs: 800,
    listes: Array.from({ length: 23 }, (_, i) => ({
      url: `${TUM}?limit=200&offset=${i * 200}`,
      extraire: (c: string) => (JSON.parse(c) as { hits: { module_code: string }[] }).hits.map((h) => `${TUM}/${encodeURIComponent(h.module_code)}`),
    })),
  },
  // Le catalogue compte 18 900 cours, surtout en tchèque : la liste les donne tous, seules les fiches des cours en anglais sont lues.
  'ceske-vysoke-uceni-technicke-v-praze-cz': {
    delaiMs: 1000,
    listes: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ url: `${CVUT}/f${n}-predmety.html`, extraire: (c: string) => lignesCvut(c).filter((l) => l.cellules[4]?.trim() === 'English').map((l) => l.lien) })),
  },
  'kungliga-tekniska-hogskolan-kth-se': {
    delaiMs: 1000,
    listes: [{
      url: `${KTH}/org?l=en`,
      extraire: (c) => (magasinKth<{ currentSchoolsWithDepartments: { departments: { code: string }[] }[] }>(c)?.currentSchoolsWithDepartments ?? []).flatMap((e) => e.departments.map((d) => `${KTH}/org/${d.code}?l=en`)),
      puis: [(c) => (magasinKth<{ departmentCourses: { kod: string }[] }>(c)?.departmentCourses ?? []).map((k) => `${KTH}/kurs/${k.kod}?l=en`)],
    }],
  },
  'lulea-tekniska-universitet-se': { delaiMs: 1000, listes: [2, 3].map((n) => ({ url: `https://www.ltu.se/sitemap${n}.xml.gz`, extraire: duPlan(/\/en\/education\/course\//) })) },
  'johannes-kepler-universitat-linz-at': {
    delaiMs: 1000,
    listes: [{
      url: 'https://studienhandbuch.jku.at/?lang=en',
      extraire: (c, u) => liens(/\/curr\/\d+/)(c, u).map((x) => `${x.replace(/[;?].*$/, '')}?lang=en`),
      puis: [(c, u) => liens(/jku\.at\/\d{4,}/)(c, u).map((x) => `${x.replace(/[;?].*$/, '')}?lang=en`)],
    }],
  },
  'ecole-polytechnique-fr': synapses('https://synapses.polytechnique.fr'),
  'ecole-nationale-superieure-de-techniques-avancees-fr': synapses('https://synapses.ensta-paris.fr'),
  'telecom-paris-fr': synapses('https://synapses.telecom-paris.fr'),
  'imt-mines-albi-fr': synapses('https://synapses.mines-albi.fr'),
  'universite-catholique-de-louvain-be': {
    delaiMs: 1000,
    listes: [{
      url: 'https://uclouvain.be/en/study-programme/programmes-per-faculty-in-2026',
      extraire: (c, u) => liens(/\/en-prog-2026-[a-z\d]+$/)(c, u).map((x) => `${x}-programme`),
      puis: [liens(/\/en-cours-2026-[a-z\d]+$/)],
    }],
  },
  'universite-de-liege-be': {
    delaiMs: 1000,
    listes: ['BAC', 'MASTER', 'MACO'].map((n) => ({
      url: `${LIEGE}/recherche.html?source=formation&fo_niveau=${n}`,
      extraire: (c: string, u: string) => liens(/\/formations\/bref\//)(c, u).map((x) => `${LIEGE}/programmes/${/([^/]+)\.html$/.exec(x)![1]}_C.html`),
      puis: [(c: string, u: string) => liens(/\/en\/cours\/[A-Z]+\d+-\d+\.html$/)(c, u)],
    })),
  },
  'politecnico-di-torino-it': {
    delaiMs: 1000,
    complet: (c) => /<\/script>\s*$/.test(c),
    listes: ['bachelor-s-degree-programmes', 'master-s-degree-programmes'].map((n) => ({
      url: `${TURIN}/${n}`,
      extraire: (c: string, u: string) => liens(new RegExp(`/${n}/[a-z-]+$`))(c, u).map((x) => `${x}/programme-curriculum`),
      puis: [(c: string) => [...c.matchAll(/p_cod_ins=([A-Z\d]+)/g)].map((m) => `https://didattica.polito.it/pls/portal30/sviluppo.guide.visualizza?p_cod_ins=${m[1]}&p_a_acc=2027&p_lang=EN`)],
    })),
  },
  'norges-teknisk-naturvitenskapelige-universitet-no': {
    delaiMs: 1000,
    listes: [{ url: 'https://www.ntnu.edu/studies/coursesearch/-/course_list/listall', extraire: liens(/\/studies\/courses\/[^/]+$/) }],
  },
  // Les listes officielles « Courses taught in English » pour les étudiants en échange, une page par faculté : la page est la source.
  'vilnius-gediminas-technical-university-lt': {
    delaiMs: 1000,
    listes: ['autumn', 'spring'].map((n) => ({ url: `${VILNIUS}/courses-taught-in-english-${n}-semester/`, extraire: liens(new RegExp(`courses-taught-in-english-${n}-semester/[^/]+/?$`)) })),
  },
  'chalmers-tekniska-hogskola-se': {
    delaiMs: 1000,
    listes: Array.from({ length: 68 }, (_, i) => ({ url: listeChalmers(i * 20), extraire: (c: string) => (JSON.parse(c) as { results: { courseCode: string }[] }).results.map((r) => `${CHALMERS}/en/education/your-studies/find-course-and-programme-syllabi/course-syllabus/${r.courseCode}/?acYear=2026/2027`) })),
  },
  'lunds-universitet-se': {
    delaiMs: 1000,
    listes: [{
      url: `${LTH}/courses/programmes?kull=false`,
      extraire: (c) => (JSON.parse(c) as { programmeCode: string }[]).map((p) => `${LTH}/courses?programmeCode=${encodeURIComponent(p.programmeCode)}&academicYearId=26_27&includePreliminary=true`),
      puis: [(c) => (JSON.parse(c) as { courseCode: string }[]).map((k) => `https://kurser.lth.se/kursplaner/26_27-en/${k.courseCode}.html`)],
    }],
  },
  // Le plan du site donne les programmes en anglais ; chacun donne ses cours, et la fiche d'un cours est un PDF.
  'ghent-university-be': {
    delaiMs: 1000,
    complet: (c) => c.startsWith('%PDF') && c.trimEnd().endsWith('%%EOF'),
    listes: [{
      url: 'https://studiekiezer.ugent.be/sitemap.xml',
      extraire: (c) => duPlan(/\.be\/(?:exchange|master|bachelor|bridging|preparatory|postgraduate|advanced)[^/]*-en$/)(c).map((u) => u.replace('ugent.be/', 'ugent.be/2026/') + '/programma'),
      puis: [(c) => [...c.matchAll(/title="([A-Z]\d{6})"/g)].map((m) => `https://studiekiezer.ugent.be/2026/studiefiche/en/${m[1]!}`)],
    }],
  },
  // La recherche du site est interdite aux robots ; le plan du site, public, donne les programmes.
  'universite-libre-de-bruxelles-ecole-polytechnique-de-bruxelles-be': {
    delaiMs: 1000,
    listes: [{
      url: 'https://www.ulb.be/seo/sitemap.xml',
      extraire: (c) => duPlan(/\/en\/programme\/(?:ba|ma|ms|me)-[a-z\d]+$/)(c).map((u) => `https://www.ulb.be/ulb/api/formation?path=${encodeURIComponent(`/ksup/programme?gen=prod&anet=${u.split('/').at(-1)!.toUpperCase()}&lang=en&`)}`),
      puis: [(c) => [...c.matchAll(/\b([A-Z]{4}-[A-Z]\d{3,4})\b/g)].map((m) => `https://www.ulb.be/en/programme/${m[1]!.toLowerCase()}`)],
    }],
  },
  // Le répertoire officiel des modules pour les étudiants en visite : un PDF par école et par session.
  'trinity-college-dublin-ie': {
    delaiMs: 1200,
    listes: ['semester-2', 'full-year-and-semester-1'].map((s) => ({ url: `https://www.tcd.ie/students/orientation/visiting-exchange/module-enrolment/${s}/`, extraire: liens(/module-enrolment\/.*\.pdf$/) })),
  },
};
