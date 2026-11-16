import { normalizeText, tokenize } from '../../logic/explorer/search';

/**
 * Aides à la recherche de la page « Explorer les cours ». Les catalogues des universités d’accueil sont rédigés en
 * anglais (quelques titres en chinois, coréen ou japonais) : une recherche en français ne trouve souvent rien.
 */

/** Recherches proposées quand rien ne correspond, en anglais comme les catalogues. */
export const EXAMPLE_SEARCHES: readonly string[] = [
  'machine learning',
  'operating system',
  'software engineering',
  'computer network',
  'database',
  'computer vision',
];

/** Terme français et terme anglais à chercher à sa place. */
export interface GlossaryEntry {
  fr: string;
  en: string;
}

/**
 * Termes français courants en génie logiciel et leur équivalent dans les catalogues. Un terme est reconnu dans une
 * recherche sans tenir compte des accents ni de la casse, y compris au pluriel (« réseaux » contient « réseau »).
 * Les expressions passent avant les mots qu’elles contiennent (« base de données » avant « données »).
 */
export const GLOSSARY: readonly GlossaryEntry[] = [
  { fr: 'apprentissage automatique', en: 'machine learning' },
  { fr: 'apprentissage profond', en: 'deep learning' },
  { fr: 'intelligence artificielle', en: 'artificial intelligence' },
  { fr: 'base de données', en: 'database' },
  { fr: 'bases de données', en: 'database' },
  { fr: 'structure de données', en: 'data structure' },
  { fr: 'structures de données', en: 'data structure' },
  { fr: 'génie logiciel', en: 'software engineering' },
  { fr: 'exploitation', en: 'operating system' },
  { fr: 'systèmes répartis', en: 'distributed system' },
  { fr: 'systèmes distribués', en: 'distributed system' },
  { fr: 'vision par ordinateur', en: 'computer vision' },
  { fr: 'architecture des ordinateurs', en: 'computer architecture' },
  { fr: 'interaction humain', en: 'human computer interaction' },
  { fr: 'interaction homme', en: 'human computer interaction' },
  { fr: 'traitement du signal', en: 'signal processing' },
  { fr: 'analyse numérique', en: 'numerical analysis' },
  { fr: 'gestion de projet', en: 'project management' },
  { fr: 'réseau', en: 'network' },
  { fr: 'logiciel', en: 'software' },
  { fr: 'sécurité', en: 'security' },
  { fr: 'algorithmique', en: 'algorithm' },
  { fr: 'algorithme', en: 'algorithm' },
  { fr: 'compilateur', en: 'compiler' },
  { fr: 'compilation', en: 'compiler' },
  { fr: 'programmation', en: 'programming' },
  { fr: 'cryptographie', en: 'cryptography' },
  { fr: 'mathématiques', en: 'mathematics' },
  { fr: 'probabilité', en: 'probability' },
  { fr: 'statistique', en: 'statistics' },
  { fr: 'optimisation', en: 'optimization' },
  { fr: 'infonuagique', en: 'cloud' },
  { fr: 'infographie', en: 'computer graphics' },
  { fr: 'graphe', en: 'graph' },
  { fr: 'électronique', en: 'electronic' },
  { fr: 'éthique', en: 'ethics' },
  { fr: 'entrepreneuriat', en: 'entrepreneurship' },
  { fr: 'conception', en: 'design' },
  { fr: 'informatique', en: 'computer' },
  { fr: 'données', en: 'data' },
];

/** Au plus trois termes proposés pour une recherche. */
export const MAX_ENGLISH_SUGGESTIONS = 3;

/**
 * Termes anglais à essayer pour une recherche en français : ceux des termes du glossaire qu’elle contient, sans
 * doublon, sans les mots qu’une expression déjà reconnue contient, ni les termes que la recherche contient déjà.
 */
export function englishSuggestions(text: string): string[] {
  const query = normalizeText(text);
  if (query === '') return [];
  const tokens = new Set(tokenize(text));
  const found: string[] = [];
  const suggestions: string[] = [];
  for (const { fr, en } of GLOSSARY) {
    const term = normalizeText(fr);
    if (!query.includes(term) || found.some((longer) => longer.includes(term))) continue;
    found.push(term);
    const english = normalizeText(en);
    if (suggestions.includes(english) || tokenize(english).every((word) => tokens.has(word))) continue;
    suggestions.push(english);
    if (suggestions.length === MAX_ENGLISH_SUGGESTIONS) break;
  }
  return suggestions;
}
