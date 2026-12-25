/** Guides d'apprentissage (« guías de aprendizaje ») communs aux écoles de l'UPM, en PDF. */
import { normalizeText } from './modele.js';

/** Pied et en-tête répétés d'une page à l'autre ; le dernier mot du nom de l'école colle au texte qui suit. */
const ENTETES = [
  /GA_[0-9A-Z]{4}_\d+\n[^]*?(?:Page|Página) \d+ (?:of|de) \d+\n?/g,
  /PR\/CL\/001\n(?:COORDINATION PROCESS OF\nLEARNING ACTIVITIES|PROCESO DE COORDINACI[OÓ]N DE\s+LAS\s+ENSEÑANZAS(?: PR\/CL\/001)?)\n?/g,
  /ANX-PR\/CL\/001-01\n(?:LEARNING GUIDE|GUÍA DE APRENDIZAJE)\nE\.T\.S\. d[^\n]*\n(?:Telecomunicaci[oó]n|Inform[aá]ticos|Industriales)?/g,
  // Certaines polices rendent ce même en-tête illisible (lettres décalées).
  /[^\n]*(?:\$&7,9,7,|\/\(\$51,1\*|\$1;3|\(76GH|7HOHFRPXQLFDFLRQ)[^\n]*\n?/g,
];

export interface GuideUpm {
  credits: number | null;
  anglais: boolean;
  description: string | null;
  plan: string | null;
}

/** Recolle les lignes coupées par la mise en page ; une puce ou un numéro ouvre une nouvelle ligne. */
const paragraphes = (t: string): string =>
  t
    .split('\n')
    .map(normalizeText)
    .filter(Boolean)
    .join('\n')
    .replace(/\n(?!\d+(?:\.\d+)*\.? |[•·▪●-])/g, ' ');

/** Gabarit 2026-2027 en anglais : rubriques en majuscules, signature électronique au pied de chaque page. */
function lireGuide2026(t: string): GuideUpm {
  const texte = t
    .replace(/Firmado Por[^]*?verifirma\/code\/\S+\n?/g, '\n')
    .replace(/PR\/CL\/001-01 GA_\S+[^\n]*\nL\.G\. [^\n]*\n/g, '');
  const rubrique = (debut: string, fin: string): string | null => {
    const corps = new RegExp(`\\n${debut}\\n([^]*?)\\n(?:${fin})\\n`).exec(texte)?.[1] ?? '';
    return paragraphes(corps).replace(/\S+@\S+/g, '') || null;
  };
  const credits = /\nCREDITS\n(\d+(?:[.,]\d+)?) ECTS/.exec(texte)?.[1];
  return {
    credits: credits ? Number(credits.replace(',', '.')) : null,
    anglais: /\nLANGUAGE\n[^\n]*ENGLISH/.test(texte),
    description: rubrique('DESCRIPTION', 'TOPICS|ACTIVITIES'),
    plan: rubrique('TOPICS', 'ACTIVITIES'),
  };
}

export function lireGuideUpm(pages: string[][]): GuideUpm {
  let t = pages.map((p) => p.join('\n')).join('\n');
  for (const r of ENTETES) t = t.replace(r, '');
  if (/^LANGUAGE\n/m.test(t)) return lireGuide2026(t);
  const entre = (debut: RegExp, fin: RegExp): string | null => {
    const morceaux = t.split(debut);
    // La première occurrence est celle de la table des matières.
    const corps = morceaux.length > 1 ? morceaux.at(-1)!.split(fin)[0]! : '';
    return paragraphes(corps).replace(/\S+@\S+/g, '') || null;
  };
  const credits = /N(?:o|º)\.? (?:of credits|de cr[eé]ditos) (\d+(?:[.,]\d+)?)/i.exec(t)?.[1];
  const resume = /\n[^\n]*?[45]\.1\.? (?:Brief description of the subject|Descripci[oó]n (?:breve )?de la asignatura)\n/i;
  const temario = /[45]\.2\.? (?:Syllabus|Temario de la asignatura)\n/i;
  const abet = entre(/Description of course content\n/, /\nList of topics to be covered/);
  // Fiche courte : un titre « NOM (5 ECTS, …): » suivi du contenu.
  const courte = /^[^\n]*\(\d+(?:[.,]\d+)? ECTS[^)]*\):\s*\n/.exec(t);
  return {
    credits: credits ? Number(credits.replace(',', '.')) : null,
    anglais: /(?:Tuition languages?|Idiomas? de impartici[oó]n)[^\n]*(?:English|Ingl[eé]s)/i.test(t),
    description: abet ?? (courte ? paragraphes(t.slice(courte[0].length)).replace(/\s*\(assessed[^)]*\)/g, '') || null : entre(resume, /\n[^\n]*?[45]\.2\.? /)),
    plan: abet ? entre(/List of topics to be covered\n/, /\nPrerequisites/) : entre(temario, /\n[^\n]*?[56]\.? (?:Schedule|Cronograma)/),
  };
}

/** Certains guides ne sont rédigés qu'en espagnol : `autre` quand ses mots outils l'emportent. */
export function langueGuide(t: string | null): 'en' | 'autre' {
  const compte = (r: RegExp): number => t?.match(r)?.length ?? 0;
  return compte(/\b(the|and|of|to|with|for)\b/gi) >= compte(/(?<![\p{L}])(de|la|el|en|y|los|las|para|con)(?![\p{L}])/giu) ? 'en' : 'autre';
}
