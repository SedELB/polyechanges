import * as cheerio from 'cheerio';
import {
  type CoursOption,
  type Grille,
  type ListeCours,
  type ListesDeSection,
  raisonNonCompare,
  type SectionVide,
} from '../../../shared/mvp/index.js';
import { identifiant, texte } from '../commun.js';
import { lireExigencesPage } from './exigences.js';
import type { CoursPolyCompare, NotionPoly, NotionsAjoutees } from './notions.js';
import type { CoursPage } from './pageCours.js';

const SIGLE = /^[A-Z]{3}\d{4}[A-Z]{0,2}$/;

/** Groupes de la page qui ne servent pas à un étudiant de LOG, avec ce que la page en dit. */
const EXCLUS = [
  // « ne peut être suivie par les personnes étudiantes inscrites au baccalauréat […] en génie logiciel »
  /Technologies de l.information pour ingénieurs/i,
];
/** Listes de l'orientation « Génie énergétique » réservées à d'autres programmes. */
const AUTRE_PROGRAMME = /^Étudiant en génie /i;

/** Une ligne sans sigle qui finit par ses crédits est un choix ; sinon, c'est l'intitulé de la liste qui suit. */
const CHOIX_SANS_SIGLE = /\s\d$/;

/** Texte d'une ligne ; la page double parfois un accent (« modalité́ »). */
const lire = (s: string): string => texte(s.replace(/é\u0301/g, 'é'));

const sansCredits = (titre: string): string => titre.replace(/\s*\([^)]*\)\s*$/, '').replace(/^\d+\.\s*/, '');

/**
 * Listes de cours au choix de la page d'un programme, dans l'ordre de la page. Les cours obligatoires de la filière
 * (ceux de la grille) n'en sont pas : seule leur sous-liste « 3 crédits parmi les cours suivants » est gardée.
 */
export function lireListes(html: string): ListeCours[] {
  const $ = cheerio.load(html);
  const listes: ListeCours[] = [];
  let groupe = '';
  let ignorer = false;
  let courante: ListeCours | null = null;
  const ouvrir = (intitule: string | null, autres: string[] = []): ListeCours => {
    const base = identifiant(sansCredits(groupe));
    const id = `${base}-${listes.filter((l) => l.groupe === groupe).length + 1}`;
    courante = { id, groupe, intitule, sigles: [], autres };
    listes.push(courante);
    return courante;
  };

  $('h2.field-titre-groupe, h3.field-titre-sous-groupe, h3.field-sous-titre, tr.titre').each((_, el) => {
    const noeud = $(el);
    if (el.tagName === 'h3' && noeud.hasClass('field-sous-titre')) {
      ignorer = false;
      ouvrir(lire(noeud.text()));
      return;
    }
    if (el.tagName !== 'tr') {
      groupe = lire(noeud.text());
      ignorer = /^Filière /i.test(groupe) || EXCLUS.some((e) => e.test(groupe));
      courante = null;
      // « Orientation personnalisée » : aucun tableau, seulement les sortes de cours permises, en liste.
      if (/^Orientation personnalisée/i.test(groupe)) {
        ouvrir(null, noeud.nextUntil('h2').addBack().parent().find('ul').first().children('li').map((_i, li) => lire($(li).text())).get());
      }
      return;
    }
    if (ignorer) return;
    const cellule = noeud.children('td.sigle').first();
    if (cellule.length > 0) {
      const sigle = lire(cellule.clone().children().remove().end().text());
      if (!SIGLE.test(sigle)) throw new Error(`Sigle illisible dans « ${groupe} » : « ${sigle} »`);
      const liste = courante ?? ouvrir(null);
      if (!liste.sigles.includes(sigle)) liste.sigles.push(sigle);
      return;
    }
    const ligne = lire(noeud.text());
    if (CHOIX_SANS_SIGLE.test(ligne)) {
      (courante ?? ouvrir(null)).autres.push(ligne.replace(/^- /, '').replace(CHOIX_SANS_SIGLE, ''));
      return;
    }
    const [intitule, ...permis] = ligne.split(/\s+-\s+(?=cours )/);
    ouvrir(intitule!.replace(/\s*:$/, ''), permis);
  });
  return listes.filter((l) => !AUTRE_PROGRAMME.test(l.intitule ?? ''));
}

/** Concentrations dont l'identifiant (tiré des liens des PDF) diffère du titre de la page. */
const TITRES_DE_CONCENTRATION: Record<string, string> = {
  'i-a-et-science-des-donnees': 'intelligence-artificielle-et-science-des-donnees',
};

/** « Un des deux cours suivants » : suite de la liste précédente. */
const SUITE = /^(?:et )?un des deux cours/i;

const parmi = (listes: readonly ListeCours[], groupe: string): ListeCours[] =>
  listes.filter((l) => identifiant(sansCredits(l.groupe)) === groupe);

/** Les listes d'un groupe dont l'intitulé répond au motif, avec leur suite. */
function avecSuite(groupe: readonly ListeCours[], motif: RegExp): ListeCours[] {
  let retenue = false;
  return groupe.filter((l) => {
    const intitule = l.intitule ?? '';
    if (!SUITE.test(intitule)) retenue = motif.test(intitule);
    return retenue;
  });
}

/** Les listes d'une orientation thématique que vise le libellé d'une section, sinon toute l'orientation. */
function listesDOrientation(libelle: string, groupe: readonly ListeCours[]): ListeCours[] {
  const motifs: RegExp[] = [];
  const bornes = /au choix \((\d+) à (\d+) cr/i.exec(libelle);
  if (bornes) motifs.push(new RegExp(`\\(\\s*${bornes[1]} à ${bornes[2]} cr`));
  if (/obligatoires/i.test(libelle)) motifs.push(/obligatoires/i);
  if (/à option/i.test(libelle)) motifs.push(/^cours à option/i);
  for (const motif of motifs) {
    const visees = avecSuite(groupe, motif);
    if (visees.length > 0) return visees;
  }
  return [...groupe];
}

/** Les listes publiées qui remplissent une section vide d'une grille ; aucune si la page n'en publie pas. */
export function listesDeSection(section: Pick<SectionVide, 'type' | 'libelle'>, concentration: string, listes: readonly ListeCours[]): string[] {
  const ids = (l: readonly ListeCours[]): string[] => l.map((x) => x.id);
  // Les grilles des orientations écrivent « <orientation> — <section> » ; une coquille y est ramenée au titre de la page.
  const titre = identifiant(section.libelle.split(' — ')[0]!).replace('entrepreunariat', 'entrepreneuriat');
  const thematiques = listes.filter((l) => /^\d+\./.test(l.groupe));
  const orientation = parmi(thematiques, titre);
  if (orientation.length > 0) return ids(listesDOrientation(section.libelle, orientation));

  const filiere = parmi(listes, 'cours-specialises-de-la-filiere-classique');
  const propres = parmi(listes, TITRES_DE_CONCENTRATION[concentration] ?? concentration);
  const estProjet = (l: ListeCours): boolean => l.sigles.some((s) => /^(?:LOG89[78]|ING8971)/.test(s));
  switch (section.type) {
    case 'choix':
      if (/^3 cr/i.test(section.libelle)) return ids(parmi(listes, 'filiere-classique'));
      return ids(propres.filter((l) => l.sigles.length === 0));
    case 'projet-integrateur':
      return ids((propres.length > 0 ? propres : filiere).filter(estProjet));
    case 'specialises':
      if (propres.length === 0) return ids(filiere.filter((l) => !estProjet(l)));
      return ids(avecSuite(propres, /obligatoire/i.test(section.libelle) ? /obligatoire/i : /\(12 crédits\)/));
    case 'orientations': {
      const personnalisee = parmi(listes, 'orientation-personnalisee');
      if (titre === 'orientation-personnalisee') return ids(personnalisee);
      return /^orientation(?:-personnalisee-ou-thematique.*)?$/.test(titre) ? ids([...personnalisee, ...thematiques]) : [];
    }
  }
}

/** Une entrée par section différente (concentration, type et libellé) des grilles. */
export function listesDesSections(grilles: readonly Grille[], listes: readonly ListeCours[]): ListesDeSection[] {
  const sections = new Map<string, ListesDeSection>();
  for (const { concentration, sectionsVides } of grilles) {
    for (const { type, libelle } of sectionsVides) {
      const cle = [concentration, type, libelle].join('|');
      if (!sections.has(cle)) sections.set(cle, { concentration, type, libelle, listes: listesDeSection({ type, libelle }, concentration, listes) });
    }
  }
  return [...sections.values()];
}

/** Année des listes publiées (« 2026-2027 »), lue dans les trimestres où les cours sont offerts. */
export function anneeDesListes(html: string): string {
  const automnes = [...new Set([...html.matchAll(/Automne (20\d\d)/g)].map((m) => Number(m[1])))];
  if (automnes.length !== 1) throw new Error(`Année des listes incertaine : ${automnes.join(', ') || 'aucun trimestre lu'}`);
  return `${automnes[0]}-${automnes[0]! + 1}`;
}

/**
 * Les cours des listes, avec ce que la page en publie, et ceux qui se comparent. Un cours d'orientation sans notions
 * (gestion, énergie, mathématiques…) est listé sans être comparé ; un cours d'une autre liste doit en avoir.
 */
export function coursDesListes(
  listes: readonly ListeCours[],
  page: ReadonlyMap<string, CoursPage>,
  critere: Record<string, NotionPoly[]>,
  ajoutees: NotionsAjoutees,
): { cours: CoursOption[]; compares: CoursPolyCompare[] } {
  const thematiques = new Set(listes.filter((l) => /^\d+\./.test(l.groupe)).flatMap((l) => l.sigles));
  const cours: CoursOption[] = [];
  const compares: CoursPolyCompare[] = [];
  for (const sigle of [...new Set(listes.flatMap((l) => l.sigles))].sort()) {
    const p = page.get(sigle);
    if (!p) throw new Error(`${sigle} est dans une liste mais n'a pas de fiche sur la page`);
    const notions = critere[sigle] ?? ajoutees.cours[sigle]?.notions;
    const raison = raisonNonCompare(p);
    if (!raison && !notions && !thematiques.has(sigle)) throw new Error(`${sigle} n'a pas de notions : à écrire dans notions-ajoutees.json`);
    const pre = lireExigencesPage(p.prealables);
    const co = lireExigencesPage(p.corequis);
    cours.push({
      sigle,
      titre: p.titre,
      credits: p.credits,
      heures: p.heures,
      prealables: pre.exigences,
      corequis: co.exigences,
      exigencesNonLues: [...pre.nonLu, ...co.nonLu],
      lien: p.lien,
      comparaison: raison ?? (notions ? 'comparee' : 'orientation'),
    });
    if (!raison && notions) compares.push({ sigle, notions, charge: { credits: p.credits, heures: p.heures } });
  }
  return { cours, compares };
}
