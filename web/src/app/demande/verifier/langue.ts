import type { Controle } from './lu';

export type Test = 'TOEFL iBT' | 'IELTS' | 'TOEIC';

/** Les notes possibles de chaque test : un nombre ailleurs n'en est pas une. */
const BORNES: Record<Test, [number, number]> = { 'TOEFL iBT': [40, 120], IELTS: [4, 9], TOEIC: [400, 990] };
const nombre = (t: string): number => Number(t.replace(',', '.'));
const valide = (test: Test, n: number): boolean => n >= BORNES[test][0] && n <= BORNES[test][1];

/** Ce qui nomme le test, puis la note minimale, dans les textes de MoveOn : « TOEFL IBT 80 », « 90 (internet) », « ●6.0 or above on the IELTS ». */
const EXIGENCES: Record<Test, RegExp[]> = {
  'TOEFL iBT': [
    /(?:to[ef]*l|toelf|tofel)[^.;|\n\d]{0,40}?(?:ibt|internet[- ]based)[^\d.;|]{0,12}(\d{2,3})(?!\d|\s?-)/i,
    /(?:toefl|tofel)[^\d;|\n]{0,12}(\d{2,3})\s*(?:\(?\s*internet|ibt)/i,
    /(\d{2,3})\s+(?:or above )?on the\s+(?:toefl\s*ibt|internet-based)/i,
    /toefl[^|]{0,60}?(\d{2,3})\s*\(internet\)/i,
  ],
  IELTS: [/ielts(?:\/ielts indicator)?[^\d;|\n]{0,45}?(\d(?:[.,]\d)?)(?![\d]|\s*(?:ans|years))/i, /(\d(?:[.,]\d)?)\s+or above on the\s+ielts/i],
  TOEIC: [/toeic[^\d;|\n]{0,12}(\d{3})(?!\d)/i, /(\d{3})\s+or above on the\s+toeic/i],
};

/** La note minimale qu'une université demande à un test, si son texte la donne sans ambiguïté. */
export function exigence(texte: string, test: Test): number | null {
  const t = texte.replace(/\s+/g, ' ');
  for (const forme of EXIGENCES[test]) {
    const n = nombre(forme.exec(t)?.[1] ?? '');
    if (valide(test, n)) return n;
  }
  return null;
}

/** Ce que dit une université qui n'attend pas de preuve d'un étudiant dont tous les cours sont en français. */
const SANS_PREUVE = [
  /^\s*(?:non|aucune?)\b/i,
  /aucun certificat|pas de test|no certificate/i,
  // Une demande pour les seuls cours en anglais.
  /(?:cours|programmes?)\b[^.]*(?:en anglais|taught in english)|english[- ]taught/i,
];
const conseille = (t: string): boolean => /recomm[ae]nd/i.test(t) && !/exig|mandatory|requis|required|minimum/i.test(t);

/**
 * Faut-il une preuve de langue ? Poly la demande dès que les cours ne sont pas donnés en français, et l'université peut la
 * demander en plus. Au moindre doute, oui : une pièce de trop vaut mieux qu'un dossier incomplet.
 * `langues` : celles de chaque cours retenu, telles que publiées.
 */
export function preuveDemandee(langues: readonly (readonly string[] | null)[], demande: string | null): boolean {
  const enFrancais = langues.length > 0 && langues.every((l) => l?.length === 1 && l[0] === 'fr');
  if (!enFrancais) return true;
  return demande !== null && !SANS_PREUVE.some((forme) => forme.test(demande)) && !conseille(demande);
}

/** L'université refuse-t-elle les tests de plus de deux ans ? */
const deuxAns = (texte: string): boolean => /(?:2|two)\s+(?:ans|years?)/i.test(texte);

const MOIS = 'jan fev|feb mar avr|apr mai|may jui jul|juil aou|aug sep oct nov dec'.split(' ').map((m) => new RegExp(`\\b(?:${m})`, 'i'));
/** Le mois du test, en mois depuis l'an 0, ou `null`. */
function moisDuTest(texte: string): number | null {
  const zone = /(?:test date|date of (?:the )?test|date du test|date d.examen)\W{0,10}(.{0,30})/i.exec(texte)?.[1];
  const annee = /\b(20\d\d)\b/.exec(zone ?? '')?.[1];
  if (!zone || !annee) return null;
  const nom = zone.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const juillet = /\b(?:jul|juil)/i.test(nom);
  const juin = /\b(?:jun|juin)/i.test(nom);
  const i = juin ? 5 : juillet ? 6 : MOIS.findIndex((m) => m.test(nom));
  const chiffres = /\b20\d\d-(\d\d)\b/.exec(zone)?.[1];
  const m = i >= 0 ? i : chiffres ? Number(chiffres) - 1 : -1;
  return m < 0 || m > 11 ? null : Number(annee) * 12 + m;
}

const TESTS: [RegExp, Test | 'Cambridge' | 'Pearson (PTE)' | 'Duolingo'][] = [
  [/toefl/i, 'TOEFL iBT'],
  [/ielts/i, 'IELTS'],
  [/toeic/i, 'TOEIC'],
  [/cambridge/i, 'Cambridge'],
  [/pearson|\bpte\b/i, 'Pearson (PTE)'],
  [/duolingo/i, 'Duolingo'],
];
const TOTAL: Record<Test, RegExp> = {
  'TOEFL iBT': /total(?:\s+score)?[^\d]{0,30}(\d{2,3})(?!\d)/i,
  IELTS: /overall(?:\s+band)?(?:\s+score)?[^\d]{0,30}(\d(?:[.,]\d)?)(?!\d)/i,
  TOEIC: /total(?:\s+score)?[^\d]{0,30}(\d{3})(?!\d)/i,
};
const ecrire = (test: string, n: number): string => (test === 'IELTS' ? n.toFixed(1).replace('.', ',') : String(n));

/** Compare une attestation à ce que l'université demande. Tout ce qui ne se lit pas clairement est dit, pas deviné. */
export function controlerLangue(texte: string, demande: string | null, jour: string): Controle[] {
  if (texte.trim().length < 40) return [{ etat: 'info', texte: 'Je n’arrive pas à lire cette image. Compare ta note à ce que l’université demande.' }];
  const test = TESTS.find(([forme]) => forme.test(texte))?.[1];
  if (!test)
    return [{ etat: 'info', texte: 'Je n’y vois pas de test connu. Un relevé de cours de langue ou une lettre va aussi, mais une attestation officielle compte plus.' }];

  const controles: Controle[] = [];
  const lue = test in TOTAL ? nombre(TOTAL[test as Test].exec(texte)?.[1] ?? '') : NaN;
  const note = test in TOTAL && valide(test as Test, lue) ? lue : null;
  const min = demande && test in TOTAL ? exigence(demande, test as Test) : null;
  if (note === null) controles.push({ etat: 'info', texte: `${test} : je ne trouve pas ta note. Compare-la à ce que l’université demande.` });
  else if (min === null) controles.push({ etat: 'ok', texte: `${test} : ${ecrire(test, note)}.` });
  else
    controles.push(
      note >= min
        ? { etat: 'ok', texte: `${test} : ${ecrire(test, note)}. L’université demande ${ecrire(test, min)}.` }
        : { etat: 'attention', texte: `${test} : ${ecrire(test, note)}, mais l’université demande ${ecrire(test, min)}.` },
    );
  const passe = moisDuTest(texte);
  if (passe !== null && demande && deuxAns(demande)) {
    const [annee, mois] = jour.split('-').map(Number);
    if (annee * 12 + mois - 1 - passe > 24) controles.push({ etat: 'attention', texte: 'Ton test a plus de 2 ans : l’université le refuse.' });
  }
  return controles;
}
