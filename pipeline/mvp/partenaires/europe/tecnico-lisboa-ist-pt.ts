/**
 * Instituto Superior Técnico (Lisbonne) : API publique FenixEdu. La liste des cours d'un master donne les titres anglais ;
 * la fiche d'un cours ne publie son programme qu'en portugais pour la plupart (`langueDescription` : `autre`).
 */
import * as cheerio from 'cheerio';
import { html, normalizeText, type CoursEurope, type LecteurEurope } from './modele.js';

const API = 'https://fenix.tecnico.ulisboa.pt/api/fenix/v1';
const MASTERS = 'https://tecnico.ulisboa.pt/en/education/courses/masters-programmes';

/** Masters dont la page dit que les cours passent en anglais dès qu'un étudiant international ou en mobilité s'inscrit. */
const DIPLOMES = {
  'MEIC-A': '2761663971475',
  'MEIC-T': '2761663971585',
  MECD: '1973086500945924',
  MMA: '2761663971473',
  MERC: '2761663971587',
  MEE: '2761663971606',
};
const HORS_SUJET = /dissertation|integrated project|extracurricular|research seminar|soft skills|communication skills/i;

export interface CoursListe {
  id: string;
  acronym: string;
  name: string;
  credits: string;
}

export const lireListe = (json: string): CoursListe[] => (JSON.parse(json) as CoursListe[]).filter((c) => !HORS_SUJET.test(c.name));

const compte = (t: string, r: RegExp): number => t.match(r)?.length ?? 0;

/** Langue d'un texte, d'après ses mots outils. */
export function langueDuTexte(t: string): 'en' | 'autre' {
  const anglais = compte(t, /\b(the|and|of|to|with|for)\b/gi);
  const portugais = compte(t, /(?<![\p{L}])(de|da|do|e|em|para|dos|das|com)(?![\p{L}])/giu);
  return anglais >= portugais ? 'en' : 'autre';
}

/** Programme publié d'une fiche : le plus long parmi les versions des différents plans d'études. */
export function lireFiche(json: string): { url: string; programme: string | null } {
  const c = JSON.parse(json) as { url: string; competences?: { program?: string | null }[] };
  const textes = (c.competences ?? []).map((x) => {
    const brut = (x.program ?? '').replace(/<\/(p|li|div)>|<br\s*\/?>/gi, ' ');
    return normalizeText(cheerio.load(brut).text().replace(/\S+@\S+/g, ''));
  });
  const programme = textes.sort((a, b) => b.length - a.length)[0] ?? '';
  const vide = /não tem programa|check the english version/i.test(programme);
  return { url: c.url, programme: programme.length >= 20 && !vide ? programme : null };
}

const lecteur: LecteurEurope = {
  universite: 'tecnico-lisboa-ist-pt',
  preuveLangue: {
    texte:
      'The programme is taught in Portuguese however may there be international or mobility students enrolled, the curricular units will be taught in English.',
    url: `${MASTERS}/computer-science-and-engineering/`,
  },
  portee:
    "Cours 2026-2027 des masters en informatique, données, mathématiques appliquées, télécommunications et électronique, en anglais dès qu'un étudiant en mobilité est inscrit. Licences (en portugais) écartées ; la plupart des programmes ne sont publiés qu'en portugais.",
  async collecter(lire) {
    const vus = new Map<string, CoursListe>();
    for (const id of Object.values(DIPLOMES)) {
      const page = await lire(`${API}/degrees/${id}/courses?academicTerm=2026/2027&lang=en-GB`);
      for (const c of lireListe(html(page))) if (!vus.has(c.acronym)) vus.set(c.acronym, c);
    }
    const cours: CoursEurope[] = [];
    for (const c of vus.values()) {
      const page = await lire(`${API}/courses/${c.id}?lang=en-GB`);
      const { url, programme } = lireFiche(html(page));
      cours.push({
        code: c.acronym,
        titre: normalizeText(c.name),
        credits: Number(c.credits) || null,
        heures: null,
        niveau: 'cycles-superieurs',
        description: programme,
        plan: null,
        langues: ['en'],
        langueDescription: programme ? langueDuTexte(programme) : 'autre',
        url,
        page,
      });
    }
    return cours;
  },
};
export default lecteur;
