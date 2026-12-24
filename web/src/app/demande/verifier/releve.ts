import type { Controle } from './lu';

/** Un trimestre : `20263` pour l'automne 2026, comme les codes de Poly (1 hiver, 2 été, 3 automne). */
type Trimestre = number;

const SAISONS: Record<string, number> = { hiver: 1, winter: 1, h: 1, ete: 2, summer: 2, e: 2, automne: 3, fall: 3, autumn: 3, a: 3 };
const NOMS = ['', 'l’hiver', 'l’été', 'l’automne'];
/** Une note de Poly, seule dans sa colonne. */
const NOTE = /(?:^|\s)(A\*|[ABCD]\+?|F|S|R|Y|EX)(?=\s|$)/;
const SIGLE = /\b[A-Z]{2,4}\s?\d{3,4}[A-Z]{0,2}\b/;

const sansAccents = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nommer = (t: Trimestre): string => `${NOMS[t % 10]} ${Math.floor(t / 10)}`;
/** « l’automne 2026 » → 20263. */
export const trimestreDe = (libelle: string): Trimestre => trimestres(libelle)[0]?.quand ?? 0;

/** Chaque trimestre écrit dans un texte, et où : « Automne 2026 », « A2026 », « 2026 Fall », « 20263 ». */
export function trimestres(texte: string): { quand: Trimestre; debut: number; fin: number }[] {
  const t = sansAccents(texte).toLowerCase();
  const mots = 'automne|hiver|ete|fall|autumn|winter|summer';
  const formes: [RegExp, (m: RegExpMatchArray) => [string, string]][] = [
    [new RegExp(`\\b(${mots})\\s*[-:,]?\\s*(20\\d\\d)\\b`, 'g'), (m) => [m[2], String(SAISONS[m[1]])]],
    [new RegExp(`\\b(20\\d\\d)\\s*[-:,]?\\s*(${mots})\\b`, 'g'), (m) => [m[1], String(SAISONS[m[2]])]],
    [/\b([ahe])\s?-?(20\d\d)\b/g, (m) => [m[2], String(SAISONS[m[1]])]],
    [/\b(20[123]\d)([123])\b/g, (m) => [m[1], m[2]]],
  ];
  return formes
    .flatMap(([forme, lire]) => [...t.matchAll(forme)].map((m) => ({ quand: Number(lire(m).join('')), debut: m.index, fin: m.index + m[0].length })))
    .sort((a, b) => a.debut - b.debut);
}

/** Le trimestre a-t-il des notes ? `null` si la mise en page ne permet pas de le dire. */
function notes(texte: string, quand: Trimestre): boolean | null {
  const lignes = sansAccents(texte).split('\n');
  let dedans = false;
  let cours = 0;
  let notees = 0;
  for (const ligne of lignes) {
    const ici = trimestres(ligne);
    if (ici.length > 0) dedans = ici.some((x) => x.quand === quand);
    if (!dedans || !SIGLE.test(ligne)) continue;
    cours++;
    if (NOTE.test(ligne.replace(SIGLE, ' '))) notees++;
  }
  return cours === 0 ? null : notees > 0;
}

export interface AttenduReleve {
  /** « l’automne 2026 », ou `null` s'il n'y a plus de dépôt à venir. */
  trimestre: string | null;
  matricule: string;
}

/** Est-ce le bon relevé : un relevé de notes, à jour pour ce dépôt, à ce matricule. */
export function controlerReleve(texte: string, attendu: AttenduReleve): Controle[] {
  if (texte.trim().length < 40)
    return [{ etat: 'attention', texte: 'C’est une image : je ne peux pas la lire. Ajoute plutôt le PDF de ton dossier étudiant, ou vérifie toi-même qu’il est à jour.' }];
  const vus = trimestres(texte).map((t) => t.quand);
  if (vus.length === 0 || !/releve|bulletin|transcript|notes?\b|grades?\b|moyenne/i.test(sansAccents(texte)))
    return [{ etat: 'attention', texte: 'Ça ne ressemble pas à un relevé de notes : je n’y trouve ni notes ni trimestres.' }];

  const controles: Controle[] = [];
  const voulu = attendu.trimestre;
  if (voulu) {
    const quand = trimestreDe(voulu);
    if (!vus.includes(quand)) {
      const dernier = Math.max(...vus.filter((v) => v <= quand), 0);
      controles.push({
        etat: 'attention',
        texte: `${voulu[0].toUpperCase()}${voulu.slice(1)} n’y est pas${dernier ? ` : il s’arrête à ${nommer(dernier)}` : ''}. Reprends-le quand tes notes sont sorties.`,
      });
    } else {
      const lues = notes(texte, quand);
      controles.push(
        lues === true
          ? { etat: 'ok', texte: `Tes notes de ${voulu} y sont.` }
          : lues === false
            ? { etat: 'attention', texte: `Tes cours de ${voulu} y sont, mais sans notes. Reprends-le quand elles sont sorties.` }
            : { etat: 'ok', texte: `Il va jusqu’à ${voulu}.` },
      );
    }
  }
  const matricule = attendu.matricule.replace(/\s/g, '');
  if (/^\d{5,9}$/.test(matricule)) {
    const colle = texte.replace(/(?<=\d)[ \u00a0-](?=\d)/g, '');
    if (colle.includes(matricule)) controles.push({ etat: 'ok', texte: 'C’est bien ton matricule.' });
    else if (/matricule/i.test(texte)) controles.push({ etat: 'attention', texte: 'Le matricule n’est pas celui de ton contrat.' });
  }
  return controles;
}
