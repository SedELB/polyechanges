/** Centrale Nantes : syllabus PDF officiels (en anglais) des options d’ingénieur 2e/3e année et des masters ouverts aux échanges. */
import { normalizeText, pagesPdf, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://www.ec-nantes.fr';
const OPTIONS = `${BASE}/engineering-programme-diplome-dingenieur/course-specialisations-yrs-23`;
const SYLLABUS = [
  ...['infosi', 'infoia', 'inforv', 'datasim', 'robotique', 'mathappli'].map((o) => `${OPTIONS}/syllabus-od-${o}-en`),
  ...['coro-dassip-m1', 'coro-dassip-m2', 'coro-imaro-m1', 'coro-imaro-m2'].map((m) => `${BASE}/study/masters/syllabus-${m}`),
];
/** Projets, stages, langues. */
const HORS = /\b(project(?! management)|internship|thesis|french|research method\w*|language|culture)\b/i;

/** Ligne de bibliographie : mention explicite, numéro [n], ou référence datée avec éditeur ou initiales. */
const BIBLIO = /^(recommended (texts?|reading)|further reading|(main )?references?\b|bibliography|suggested reading|text ?books?\b|online res+ources|\[\d+\])/i;
const EDITEUR = /\b(press|wiley|springer|prentice|pearson|elsevier|dunod|hall|edition|éditions?|eyrolles|o.reilly|mcgraw|academic)\b/i;
const MAISON = /\bPMID\b|,.*\b(Springer|Wiley|Athena Scientific|Prentice[ -]Hall|McGraw[ -]?Hill|(MIT|Cambridge University|Oxford University|Academic) Press)\b/;
const reference = (l: string): boolean => BIBLIO.test(l) || MAISON.test(l) || (/\b(19|20)\d\d\b/.test(l) && (EDITEUR.test(l) || /\b[A-Z]\.\s?[A-Z][a-z]+/.test(l)));

function sansBibliographie(lignes: string[]): string[] {
  let fin = lignes.findIndex(reference);
  if (fin < 0) return lignes;
  // Une référence sur deux lignes commence par ses auteurs.
  while (fin > 0 && /^[•\-]?\s*([A-Z]\.\s?)+[A-Z][\p{L}-]+/u.test(lignes[fin - 1]!)) fin--;
  return lignes.slice(0, fin);
}

const texte = (l: string[]): string | null => normalizeText(sansBibliographie(l).join(' ')) || null;

/** Les cours d’un syllabus : chacun commence à la page « titre [CODE] » suivie du nom du responsable (non gardé). */
export function lireSyllabus(pages: string[][]): (CoursLuAsie & { langues: LangueCours[] })[] {
  const debuts = pages.flatMap((p, i) => (p.some((l) => /^LEAD PROFESSOR/.test(l)) ? [i] : []));
  const cours = [];
  for (const [n, i] of debuts.entries()) {
    const lignes = pages.slice(i, debuts[n + 1] ?? pages.length).flat();
    const resp = lignes.findIndex((l) => /^LEAD PROFESSOR/.test(l));
    const entete = /^(.*)\[([A-Z0-9_\- ]+)\]$/.exec(normalizeText(lignes.slice(0, resp).join(' ')));
    const langue = lignes.map((l) => /^((?:English|French)(?:\s*[\/,&]\s*(?:English|French))?) (\d+(?:\.\d+)?) (\d+) hrs (\d+) hrs (\d+) hrs/.exec(l)).find(Boolean);
    if (!entete || !langue) continue;
    // Le contenu suit la ligne du programme.
    const apres = lignes.findIndex((l, j) => j > resp && /^(ENGINEERING - |Master Programme)/.test(l));
    const corps = lignes.slice(apres + 1);
    const section = (nom: string): number => corps.indexOf(nom);
    const stop = corps.findIndex((l) => /^(Course material|Skills developed|Skills assessed|Sustainable Development|Assessment$)/.test(l));
    const fin = stop < 0 ? corps.length : stop;
    let description: string | null;
    let plan: string | null = null;
    if (/^ENGINEERING - /.test(lignes[apres] ?? '')) {
      // Gabarit des options : rubriques « Requirements », « Objectives », « Course contents ».
      const o = section('Objectives');
      const c = section('Course contents');
      description = o < 0 ? null : texte(corps.slice(o + 1, c < 0 ? fin : c));
      plan = c < 0 ? null : texte(corps.slice(c + 1, fin));
    } else {
      // Gabarit des masters : le texte d’abord, les libellés des rubriques après.
      const o = section('Objectives');
      description = texte(corps.slice(0, o >= 0 && o < fin ? o : fin));
    }
    const [, noms, ects, cm, td, tp] = langue;
    cours.push({
      code: entete[2]!.trim(),
      titre: normalizeText(entete[1]!),
      credits: Number(ects),
      heures: `${cm} h de cours, ${td} h de TD et ${tp} h de laboratoire au total`,
      niveau: 'cycles-superieurs' as const,
      description: description ?? plan,
      plan: description ? plan : null,
      langues: [...(/English/.test(noms!) ? (['en'] as const) : []), ...(/French/.test(noms!) ? (['fr'] as const) : [])],
    });
  }
  return cours;
}

const lecteur: LecteurEurope = {
  universite: 'ecole-centrale-nantes-fr',
  preuveLangue: { texte: 'Colonne « Language of instruction » de chaque cours du syllabus (English ou French)', url: SYLLABUS[0]! },
  portee:
    'Syllabus 2026-2027 des options d’informatique, données, signal, robotique et mathématiques (2e/3e année) et des masters ' +
    'Control and Robotics (DASSIP, robotique avancée), sans les projets. Décrits en anglais ; le tronc commun n’est pas lu.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const url of SYLLABUS) {
      const page = await lire(url);
      for (const c of lireSyllabus(await pagesPdf(page)))
        if (!HORS.test(c.titre)) cours.push({ ...c, langueDescription: 'en', url, page });
    }
    return cours;
  },
};

export default lecteur;
