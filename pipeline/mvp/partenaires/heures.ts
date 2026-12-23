/** Formes d'enseignement écrites en anglais dans les catalogues d'Europe, en français. */
const FORMES: [RegExp, string][] = [
  [/^lectures?$/i, 'de cours'],
  [/^(?:class(?:es)?|exercises?|practical works?)$/i, 'd’exercices'],
  [/^(?:laborator(?:y|ies)|laboratory works?|labs?|lab sessions?)$/i, 'de laboratoire'],
  [/^practical sessions?$/i, 'de travaux pratiques'],
  [/^projects?$/i, 'de projet'],
  [/^seminars?$/i, 'de séminaire'],
  [/^tutorials?$/i, 'de travaux dirigés'],
];
const enFrancais = (forme: string): string | null => FORMES.find(([r]) => r.test(forme.trim()))?.[1] ?? null;

type Duree = 'semaine' | 'total' | 'inconnue';
interface Partie {
  texte: string;
  duree: Duree;
}

/** « 2 SWS of exercises », « exercises 2 SWS », « Laboratory works – 15 », « 2 lectures » ou « 1 laboratory hour ». */
function lirePartie(p: string): Partie | null {
  const unite = (u: string): Duree => (/sws/i.test(u) ? 'semaine' : 'inconnue');
  let m = /^(\d+(?:[.,]\d+)?)\s*(SWS|h|hours?) of ([a-z ]+)$/i.exec(p);
  if (m) return partie(`${m[1]} h`, m[3], unite(m[2]));
  m = /^([a-z ]+?)\s*(\d+(?:[.,]\d+)?)\s*(SWS|h|hours?)$/i.exec(p);
  if (m) return partie(`${m[2]} h`, m[1], unite(m[3]));
  m = /^([a-z ]+?)\s*[-–]\s*(\d+)$/i.exec(p);
  if (m) return partie(`${m[2]} h`, m[1], 'total');
  m = /^(\d+) (laboratory) hours?$/i.exec(p);
  if (m) return partie(`${m[1]} h`, m[2], 'inconnue');
  m = /^(\d+) exams?$/i.exec(p);
  if (m) return { texte: `${m[1]} examen${m[1] === '1' ? '' : 's'}`, duree: 'inconnue' };
  m = /^(\d+) (lectures?|tutorials?|labs?|practical sessions?)$/i.exec(p);
  return m && partie(`${m[1]} séance${m[1] === '1' ? '' : 's'}`, m[2], 'inconnue');
}

function partie(nombre: string, forme: string, duree: Duree): Partie | null {
  const fr = enFrancais(forme);
  return fr === null ? null : { texte: `${nombre} ${fr}`, duree };
}

/** Les phrases courtes qui donnent un seul nombre. */
const PHRASES: [RegExp, string][] = [
  [/^(?:Nb|Number of) hours: (\d+)(?:\.00)?\s*(?:h|hours)?\.?$/i, '$1 h'],
  [/^Total hours: (\d+)$/i, '$1 h au total'],
  [/^Total lecture hours: (\d+)$/i, '$1 h de cours au total'],
  [/^(\d+) lectures per week$/i, '$1 séances de cours par semaine'],
];

/**
 * Les heures publiées en anglais, écrites en français sans rien ajouter : « par semaine » ne vient que de l'unité
 * allemande SWS, « au total » que des catalogues qui donnent le semestre entier. Une forme inconnue ou répétée laisse
 * le texte publié tel quel.
 */
export function heuresEnFrancais(publie: string): string {
  const phrase = PHRASES.find(([r]) => r.test(publie));
  if (phrase) return publie.replace(phrase[0], phrase[1]);
  const total = / au total$/.test(publie) || /^Full-time studies: /.test(publie);
  const parties = publie
    .replace(/ au total$/, '')
    .replace(/^Full-time studies: /, '')
    .split(/[,;]\s*| \+ /)
    .map((p) => lirePartie(p.trim()));
  if (parties.some((p) => p === null)) return publie;
  const lues = parties as Partie[];
  const formes = lues.map((p) => p.texte.replace(/^\S+ \S+ /, ''));
  if (new Set(formes).size < formes.length) return publie;
  if (lues.every((p) => p.duree === 'semaine')) return `${lues.map((p) => p.texte).join(', ')} par semaine`;
  const texte = lues.map((p) => (p.duree === 'semaine' ? `${p.texte} par semaine` : p.texte)).join(', ');
  return total ? `${texte} au total` : texte;
}
