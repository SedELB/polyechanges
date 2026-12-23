/**
 * Université de Gand : la page du programme 2026-2027 du master « Computer Science Engineering » liste les cours ;
 * chaque fiche est un PDF qui publie ses langues d'enseignement.
 */
import { html, normalizeText, pagesPdf, lireOuRien, type CoursEurope, type LangueCours, type LecteurEurope } from './modele.js';

const BASE = 'https://studiekiezer.ugent.be/2026/';
const LISTE = `${BASE}master-of-science-in-computer-science-engineering-en/programma`;
/** Thèses, stages et matières hors du domaine. */
const HORS_DOMAINE = /dissertation|thesis|internship|\bstage\b|physic|chemi|biolog|mechanic|thermo|power|energy/i;

const INTERTITRES = [
  'Keywords', 'Position of the course', 'Contents', 'Initial competences', 'Final competences', 'Conditions for credit contract',
  'Conditions for exam contract', 'Teaching methods', 'Extra information on the teaching methods', 'Study material',
  'References', 'Course content-related study coaching', 'Assessment moments',
];

export type FicheLue = Omit<CoursEurope, 'niveau' | 'url' | 'page' | 'plan' | 'description'> & {
  description: string | null;
  plan: string | null;
};

/** Lignes d'une rubrique, les puces rejointes avec leurs suites. */
function rubrique(lignes: string[], nom: string): string {
  const debut = lignes.indexOf(nom);
  if (debut < 0) return '';
  const reste = lignes.slice(debut + 1);
  const fin = reste.findIndex((l) => INTERTITRES.includes(l));
  const texte = reste
    .slice(0, fin < 0 ? reste.length : fin)
    // Mentions d'approbation, puis pieds de page et numéros de version isolés.
    .map((l) => l.replace(/\s*\(Approved\)\s*/g, ' ').replace(/^1 (?=[a-z])/, '').trim())
    .filter((l) => !/^(\d{1,2}|\d+ pages)$/i.test(l))
    .join('\n')
    // Une ligne qui ne commence ni par une puce ni par un numéro continue la précédente.
    .replace(/\n(?=[a-z(])/g, ' ');
  return texte.split('\n').map((l) => normalizeText(l.replace(/^(•\s*)+/, ''))).filter(Boolean).join('\n');
}

export function lireFiche(lignes: string[]): FicheLue | null {
  const entete = lignes.join(' ');
  const t = /^(.+?)\s*\(([A-Z]\d{6})\)/.exec(entete);
  const langue = /Teaching languages\s+(.{0,60}?)\s+(?:Keywords|Position of the course|Contents)/.exec(entete)?.[1] ?? '';
  const langues: LangueCours[] = [];
  if (/English/.test(langue)) langues.push('en');
  if (/French/.test(langue)) langues.push('fr');
  if (!t || langues.length === 0) return null;
  const credits = /Credits\s+(\d+(?:\.\d+)?)/.exec(entete)?.[1];
  const description = [rubrique(lignes, 'Position of the course'), rubrique(lignes, 'Contents')].filter(Boolean).join('\n');
  return {
    code: t[2]!,
    titre: normalizeText(t[1]!),
    credits: credits ? Number(credits) : null,
    // La fiche publie une charge de travail, pas des heures de cours.
    heures: null,
    description: description || null,
    plan: rubrique(lignes, 'Final competences').replace(/^\d+ /gm, '') || null,
    langues,
    langueDescription: 'en',
  };
}

const lecteur: LecteurEurope = {
  universite: 'ghent-university-be',
  preuveLangue: { texte: 'Rubrique « Teaching languages » de chaque fiche de cours 2026-2027.', url: `${BASE}studiefiche/en/E017930` },
  portee: 'Cours du master « Computer Science Engineering » 2026-2027 donnés en anglais. Les autres programmes n’ont pas été lus.',
  async collecter(lire) {
    const liste = html(await lire(LISTE));
    const codes = [...new Set([...liste.matchAll(/title="([A-Z]\d{6})"/g)].map((m) => m[1]!))].sort();
    const cours: CoursEurope[] = [];
    for (const code of codes) {
      const url = `${BASE}studiefiche/en/${code}`;
      const page = await lireOuRien(lire, url);
      if (!page || page.corps.subarray(0, 4).toString() !== '%PDF') continue;
      const lignes = (await pagesPdf(page)).flat().map(normalizeText).filter(Boolean);
      const fiche = lireFiche(lignes);
      if (!fiche || HORS_DOMAINE.test(fiche.titre)) continue;
      cours.push({ ...fiche, niveau: 'cycles-superieurs', url, page });
    }
    return cours;
  },
};

export default lecteur;
