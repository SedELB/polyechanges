/** La langue d'un texte européen, d'après ses petits mots : « the », « und », « och »… */
import type { Langue } from './modele.js';

const MOTS: Partial<Record<Langue, string>> = {
  en: 'the of and to in is are for with on by this that will be an as from students course which their or can',
  fr: 'le la les des du et en est sont pour avec par ce cette dans aux un une sur au étudiants cours qui',
  de: 'der die das und von zu den mit für auf ist sind werden eine einer im des dem studierenden durch oder sowie',
  es: 'el los las del y en para con por una un que se como sus al es estudiantes asignatura su',
  it: 'il lo gli della delle dei di e per con una un che si degli nel sono studenti corso alla del',
  nl: 'de het een van en in voor met op zijn worden aan door te die dat student deze naar kan',
  sv: 'och att för med som av en ett är den på om till kursen studenten ska det kan inom samt',
  no: 'og å for med som av en et er den på om til emnet studenten skal det kan innen samt ikke etter',
  pt: 'os as do da dos das e em para com por uma um que se no na ao são estudantes de o a',
  cs: 'a v na se je pro s o z k do jsou které jako studenti předmětu i ve při',
  pl: 'i w na z do się jest dla oraz o od przez są student jako po ma',
  lt: 'ir į iš su yra kaip apie studentai per tai bei jų',
  fi: 'ja on että se opiskelija osaa sekä tai kurssin ovat voi kun hän',
};
const LEXIQUES = Object.entries(MOTS).map(([l, m]) => [l as Langue, new Set(m!.split(' '))] as const);

/** Les langues dans lesquelles une université publie, d'après le pays de son identifiant : les autres ne sont pas devinées. */
const PAYS: Record<string, Langue[]> = { se: ['sv'], no: ['no'], de: ['de'], at: ['de'], ch: ['fr', 'de'], cz: ['cs'], fr: ['fr'], be: ['fr', 'nl'], fi: ['fi', 'sv'], es: ['es'], it: ['it'], pt: ['pt'], pl: ['pl'], lt: ['lt'], nl: ['nl'], lu: ['fr', 'de'] };
export const languesDuPays = (universite: string): Langue[] => ['en', ...(PAYS[universite.split('-').at(-1)!] ?? [])];

/** `parDefaut` : la langue annoncée, gardée quand le texte est trop court pour trancher. */
export function langueEurope(texte: string, parDefaut: Langue = 'en', parmi?: readonly Langue[]): Langue {
  const mots = texte.toLowerCase().match(/\p{L}+/gu)?.slice(0, 400) ?? [];
  let mieux: [Langue, number] = [parDefaut, 0];
  for (const [l, lexique] of LEXIQUES) {
    if (parmi && !parmi.includes(l)) continue;
    let n = 0;
    for (const m of mots) if (lexique.has(m)) n++;
    // À égalité (« en » en suédois et en français), la langue annoncée l'emporte.
    if (n > mieux[1] || (n === mieux[1] && l === parDefaut)) mieux = [l, n];
  }
  return mieux[1] >= 2 || mots.length > 60 ? mieux[0] : parDefaut;
}

const CODES: [RegExp, Langue][] = [
  [/engl|angl|ingl[eé]s|ingles/i, 'en'], [/fran[cç]|french|frans/i, 'fr'], [/german|deutsch|allem|duits/i, 'de'], [/spanish|espa[nñ]|castell|espagn/i, 'es'], [/catal/i, 'ca'], [/ital/i, 'it'],
  [/dutch|nederl|néerl/i, 'nl'], [/swed|svensk|suéd/i, 'sv'], [/norw|norsk/i, 'no'], [/portug/i, 'pt'], [/czech|tchèque/i, 'cs'], [/polish|polonais/i, 'pl'], [/lithuan/i, 'lt'], [/finn/i, 'fi'],
];
/** « English, French » → en, fr. Une langue inconnue de cette liste n'est pas rendue. */
export const languesDe = (t: string | null | undefined): string[] => (t ? CODES.filter(([m]) => m.test(t)).map(([, l]) => l) : []);

const TITRE_ANGLAIS = /^(?:and|of|the|for|to|in|with|on|by|an|data|design|systems?|control|analysis|theory|networks?|software|computer|computers|science|sciences|statistics|statistical|models?|methods|mathematics|telecommunications|electronics?|digital|architectures?|project|management|applications?|basic|advanced|linear|power|energy|security|database|databases|language|web|research|business|internet|artificial|intelligence|optimization|probability|structures|operating|embedded|knowledge|law|quality|environment|machines?|physics|chemistry|foundations|principles|topics)$|(?:ing|ings|ics|ical|ity|ness|ogy|phy|ship|ware)$/;
const TITRE_FRANCAIS = /^(?:de|du|des|et|la|le|les|en|aux?|pour|par|sur|dans|une?|données|réseaux|analyse|systèmes?|commande|langages?|logiciels?|informatique|projet|gestion|calcul|apprentissage|traitement|bases?|théorie|modèles?|méthodes?)$|[éèêàçùôîœ]|(?:iques?|ments?|tés?|eurs?|ages?|elles?|eaux|ité)$/;
/** Un titre a trop peu de petits mots pour `langueEurope` : ses terminaisons aident. Le français est la langue d'à côté qui s'y prête. */
export function titreEnAnglais(titre: string, parDefaut: boolean): boolean {
  const mots = titre.toLowerCase().replace(/\b[dl]['’]/g, 'de ').match(/\p{L}{2,}/gu) ?? [];
  const compte = (m: RegExp): number => mots.filter((x) => m.test(x)).length;
  const [en, fr] = [compte(TITRE_ANGLAIS), compte(TITRE_FRANCAIS)];
  return en === fr ? parDefaut : en > fr;
}
