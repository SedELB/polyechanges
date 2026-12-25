import type { Controle } from './lu';
import { NOMS_PIECES, porteLeNom, reconnaitre } from './nature';

/** Un trimestre : `20263` pour l'automne 2026, comme les codes de Poly (1 hiver, 2 été, 3 automne). */
type Trimestre = number;

const SAISONS: Record<string, number> = { hiver: 1, winter: 1, h: 1, ete: 2, summer: 2, e: 2, automne: 3, fall: 3, autumn: 3, a: 3 };
const NOMS = ['', 'l’hiver', 'l’été', 'l’automne'];
/** Une note de Poly, seule dans sa colonne ; un « C » se lit parfois « c » sur une image. */
const NOTE = /(?:^|\s)(A\*|[ABCDc]\+?|F|S|R|P|Y|EX)(?=\s|$)/;
/** Un cours, en début de ligne. Sur une image, un chiffre du sigle peut manquer : la ligne compte, le sigle ne se montre pas. */
const COURS = /^\W*([A-Z]{2,4}\s?\d{3,4}[A-Z]{0,2})\b(.*)$/;
/** Après le titre d'un cours : ses crédits, puis sa note ou son lien au programme (« 3   B+ », « 3   OB »). */
const COLONNES = /\s\d{1,2}(?:[.,]\d{1,2})?\s+(?:A\*|[ABCDc]\+?|[FSRPY]|EX|[OoHhCc][BbPpCc])(?=\s|$)/;
const SIGLE_SUR = /^[A-Z]{2,3}\d{4}[A-Z]{0,2}$/;
const ecrireDate = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const sansAccents = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nommer = (t: Trimestre): string => `${NOMS[t % 10]} ${Math.floor(t / 10)}`;
/** « l’automne 2026 » → 20263. */
export const trimestreDe = (libelle: string): Trimestre => trimestres(libelle)[0]?.quand ?? 0;

/** Chaque trimestre écrit dans un texte, et où : « Automne 2026 », « A2026 », « 2026 Fall », « 20263 ». */
export function trimestres(texte: string): { quand: Trimestre; debut: number; fin: number }[] {
  const t = sansAccents(texte).toLowerCase();
  const mots = 'automne|hiver|ete|fall|autumn|winter|summer';
  const formes: [RegExp, (m: RegExpMatchArray) => [string, string]][] = [
    // « Trimestre d'automne 2026 » : l'apostrophe se perd parfois sur une image.
    [new RegExp(`\\b(?:d\\W?\\s?)?(${mots})\\s*[-:,]?\\s*(20\\d\\d)\\b`, 'g'), (m) => [m[2], String(SAISONS[m[1]])]],
    [new RegExp(`\\b(20\\d\\d)\\s*[-:,]?\\s*(${mots})\\b`, 'g'), (m) => [m[1], String(SAISONS[m[2]])]],
    [/\b([ahe])\s?-?(20\d\d)\b/g, (m) => [m[2], String(SAISONS[m[1]])]],
    [/\b(20[123]\d)([123])\b/g, (m) => [m[1], m[2]]],
  ];
  return formes
    .flatMap(([forme, lire]) => [...t.matchAll(forme)].map((m) => ({ quand: Number(lire(m).join('')), debut: m.index, fin: m.index + m[0].length })))
    .sort((a, b) => a.debut - b.debut);
}

/** Les lignes d'un tableau de cours : sigle, titre, crédits, puis note ou lien. Une liste de cours dans un CV n'en a pas. */
export const rangees = (texte: string): number =>
  sansAccents(texte).split(/[\n\f]/).filter((l) => COLONNES.test(COURS.exec(l)?.[2] ?? '')).length;

interface CoursLu {
  /** `null` quand il se lit mal. */
  sigle: string | null;
  credits: number;
  note: boolean;
}

interface TrimestreLu {
  /** Seulement sous « Choix de cours », où Poly met les cours qui n'ont pas encore de note. */
  inscrit: boolean;
  cours: CoursLu[];
  /** Les crédits lus font le total imprimé (« 12 sur 15 ») : aucun cours n'a échappé à la lecture. */
  tousLus: boolean;
}

/** Ce que le relevé dit d'un trimestre. */
function lireTrimestre(texte: string, quand: Trimestre): TrimestreLu {
  const cours: CoursLu[] = [];
  let total = -1;
  let choix = false;
  let dedans = false;
  let avecNotes = false;
  for (const ligne of sansAccents(texte).split(/[\n\f]/)) {
    if (/choix de cours/i.test(ligne)) choix = true;
    const ici = trimestres(ligne);
    if (ici.length > 0) {
      dedans = ici.some((x) => x.quand === quand);
      if (dedans && !choix) avecNotes = true;
    }
    if (!dedans) continue;
    total = Number(/credits acquis\D*\d+\s+sur\s+(\d+)/i.exec(ligne)?.[1] ?? total);
    const [, sigle, reste] = COURS.exec(ligne) ?? [];
    if (!sigle) continue;
    // Crédits, note, valeur, lien, moyenne du groupe : deux nombres à virgule, c'est un cours noté, même si la lettre se lit mal.
    const note = NOTE.test(reste) || (reste.match(/\d[.,]\d\d\b/g) ?? []).length > 1;
    cours.push({ sigle: SIGLE_SUR.test(sigle) ? sigle : null, credits: Number(/\s(\d{1,2})(?=\s|$)/.exec(reste)?.[1] ?? 0), note });
  }
  return { inscrit: choix && !avecNotes, cours, tousLus: cours.reduce((t, c) => t + c.credits, 0) === total };
}

/** « 3 septembre 2026 », la date d'émission du relevé, si elle se lit. */
function emission(texte: string): string | null {
  const [, annee, mois, jour] = /emission\W{0,4}(20\d\d)\s?[/-]\s?(\d\d)\s?[/-]\s?(\d\d)(?!\d)/i.exec(sansAccents(texte)) ?? [];
  const date = new Date(`${annee}-${mois}-${jour}`);
  return Number.isNaN(date.getTime()) ? null : ecrireDate.format(date);
}

/** La page qui manque, quand le relevé annonce « page 1 de 2 » et que le fichier est plus court. */
function pageManquante(texte: string): string | null {
  const vues = [...texte.matchAll(/\bpage\s+(\d)\s+(?:de|sur|of)\s+(\d)\b/gi)].map((m) => [Number(m[1]), Number(m[2])]);
  const total = Math.max(0, ...vues.filter(([n, t]) => n >= 1 && n <= t).map(([, t]) => t));
  if (total <= texte.split('\f').length) return null;
  const absentes = Array.from({ length: total }, (_, i) => i + 1).filter((n) => !vues.some(([v]) => v === n));
  return absentes.length === 1 ? `la page ${absentes[0]}` : 'des pages';
}

const majuscule = (t: string): string => t[0].toUpperCase() + t.slice(1);
const liste = (t: string[]): string => t.join(', ').replace(/, ([^,]*)$/, ' et $1');

export interface AttenduReleve {
  /** « l’automne 2026 », ou `null` s'il n'y a plus de dépôt à venir. */
  trimestre: string | null;
  matricule: string;
  nom: string;
  prenom: string;
}

/** Est-ce le bon relevé : complet, à jour pour ce dépôt, à ce matricule. `image` : lu sur un scan ou une photo, où un chiffre peut se lire mal. */
export function controlerReleve(texte: string, attendu: AttenduReleve, image = false): Controle[] {
  if (texte.trim().length < 40)
    return [{ etat: 'attention', texte: 'Je n’arrive pas à lire cette image. Ajoute plutôt le PDF de ton dossier étudiant.' }];
  const nature = reconnaitre(texte);
  if (nature !== 'releve')
    return [
      {
        etat: 'attention',
        texte: nature ? `C’est ${NOMS_PIECES[nature]}, pas un relevé de notes.` : 'Je n’y reconnais pas le relevé de Poly : aucun tableau de cours avec des notes.',
      },
    ];
  const vus = trimestres(texte).map((t) => t.quand);

  const manque = pageManquante(texte);
  const illisibles = texte.split('\f').flatMap((p, i) => (p.trim() === '' ? [i + 1] : []));
  const voulu = attendu.trimestre;
  // Ce qu'on cherche est peut-être sur la page qui manque, ou sur celle qui ne se lit pas.
  const ailleurs = (!!manque || illisibles.length > 0) && !!voulu && !vus.includes(trimestreDe(voulu));
  return [
    ...(manque ? [{ etat: 'attention' as const, texte: `Il manque ${manque} : mets tout le relevé dans un seul PDF.` }] : []),
    ...(illisibles.length > 0 && ailleurs
      ? [{ etat: 'attention' as const, texte: `Je n’arrive pas à lire la page ${liste(illisibles.map(String))}. Vérifie que tes notes de ${voulu} y sont.` }]
      : []),
    ...(voulu && !ailleurs ? controlerTrimestre(texte, voulu, vus, image) : []),
    ...controlerPersonne(texte, attendu, image),
  ];
}

function controlerTrimestre(texte: string, voulu: string, vus: Trimestre[], image: boolean): Controle[] {
  const quand = trimestreDe(voulu);
  const emis = emission(texte);
  const reprendre = 'Reprends-le dans ton dossier étudiant quand tes notes sont sorties.';
  if (!vus.includes(quand)) {
    const dernier = Math.max(...vus.filter((v) => v <= quand), 0);
    return [{ etat: 'attention', texte: `${majuscule(voulu)} n’y est pas${dernier ? ` : il s’arrête à ${nommer(dernier)}` : ''}. ${reprendre}` }];
  }
  const { inscrit, cours, tousLus } = lireTrimestre(texte, quand);
  const sansNote = cours.filter((c) => !c.note);
  if (inscrit || (!image && cours.length > 0 && sansNote.length === cours.length))
    return [{ etat: 'attention', texte: `${emis ? `Ce relevé date du ${emis} : tes` : 'Tes'} cours de ${voulu} y sont, mais pas encore tes notes. ${reprendre}` }];
  if (sansNote.length === cours.length) return [{ etat: 'info', texte: `${majuscule(voulu)} y est, mais je n’arrive pas à lire tes notes. Vérifie qu’elles y sont.` }];
  if (sansNote.length > 0) {
    const sigles = sansNote.map((c) => c.sigle);
    const lesquels = sigles.every((x) => x !== null) ? liste(sigles) : `${sansNote.length} cours`;
    // Sur une image, c'est plus souvent une lettre mal lue qu'une note absente.
    return [{ etat: image ? 'info' : 'attention', texte: `Pour ${voulu}, je ne vois pas de note à côté de ${lesquels}. Vérifie avant de l’envoyer.` }];
  }
  return [{ etat: 'ok', texte: `Tes notes de ${voulu} y sont${image && !tousLus ? '' : `, pour ${cours.length} cours`}.` }];
}

/** À toi : par le matricule, sinon par le nom. */
function controlerPersonne(texte: string, attendu: AttenduReleve, image: boolean): Controle[] {
  const matricule = attendu.matricule.replace(/\s/g, '');
  if (!/^\d{5,9}$/.test(matricule)) {
    const nom = porteLeNom(texte, attendu.nom, attendu.prenom);
    if (nom === null) return [];
    return [nom ? { etat: 'ok', texte: 'Il est à ton nom.' } : { etat: image ? 'info' : 'attention', texte: `Je n’y trouve pas « ${attendu.prenom} ${attendu.nom} ».` }];
  }
  if (texte.replace(/(?<=\d)[ \u00a0-](?=\d)/g, '').includes(matricule)) return [{ etat: 'ok', texte: 'C’est bien ton matricule.' }];
  // Le bulletin de Poly n'écrit pas « matricule » : c'est son seul nombre de sept chiffres, répété sur chaque page.
  const lus = [...texte.matchAll(/(?<![\d/.,-])\d{7}(?![\d/.,-])/g)].map((m) => m[0]);
  if (!lus[0]) return [];
  const sur = !image || lus.filter((l) => l === lus[0]).length > 1;
  return sur
    ? [{ etat: 'attention', texte: `Ce relevé porte le matricule ${lus[0]}, mais ton contrat dit ${matricule}.` }]
    : [{ etat: 'info', texte: 'Je lis mal le matricule sur cette image. Vérifie que c’est le tien.' }];
}
