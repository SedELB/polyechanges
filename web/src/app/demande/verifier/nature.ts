import { rangees, trimestres } from './releve';
import { testLu } from './langue';

/** Ce qu'un document est vraiment, d'après ce qui est écrit dessus. */
export type Nature = 'releve' | 'cv' | 'lettre' | 'test' | 'contrat' | 'guide' | 'projet';

export const NOMS_PIECES: Record<Nature, string> = {
  releve: 'un relevé de notes',
  cv: 'un CV',
  lettre: 'une lettre',
  test: 'un test de langue',
  contrat: 'un contrat d’études',
  guide: 'le guide des contrats',
  projet: 'le formulaire de projet intégrateur',
};

/** Sans accents ni majuscules, avec une seule sorte d'apostrophe. */
export const plat = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").toLowerCase();
const mots = (t: string): string[] => plat(t).match(/[a-zß]+/g) ?? [];
const combien = (t: string, indices: readonly RegExp[]): number => indices.filter((i) => i.test(t)).length;

/** Ce que le bulletin de Poly imprime. Un CV peut en avoir un ou deux (« Polytechnique », « moyenne »), jamais trois avec un tableau de cours. */
const BULLETIN = [
  /bulletin cumulatif|releve de notes/, /credits acquis/, /moyenne\s*(?:cumulative|:)/, /fin du releve/, /choix de cours/,
  /date d.{0,2}emission/, /trimestre d.{0,2}(?:hiver|ete|automne)/, /matricule/, /polytechnique/,
];

/** Les titres de section d'un CV, en français et en anglais. */
const RUBRIQUES: Record<string, RegExp> = {
  formation: /^(?:formations?|education|etudes|scolarite|diplomes?|parcours (?:academique|scolaire))\b/,
  experience: /^(?:experiences?|emplois?|employment|stages?|internships?|work history|parcours professionnel)\b/,
  competences: /^(?:competences?|habiletes|aptitudes|skills|technologies|connaissances|outils)\b/,
  projets: /^(?:projets?|projects?|realisations)\b/,
  langues: /^(?:langues?|languages?)\b/,
  engagement: /^(?:benevolat|implications?|engagements?|volunteer\w*|activites|activities|extracurriculars?|leadership)\b/,
  interets: /^(?:centres? d'interets?|interets?|loisirs|interests|hobbies)\b/,
  prix: /^(?:prix|bourses?|distinctions?|awards?|honou?rs|scholarships?)\b/,
  autres: /^(?:certifications?|certificats?|publications?|references?)\b/,
  profil: /^(?:profil|profile|sommaire|summary|objectifs?|objective|a propos|about me)\b/,
};
const ADJECTIFS = /^(?:mes|my|academic|professional|work|technical|relevant|key|personal|selected)\s+/;
const CONTACT = /[\w.+-]+@[\w-]+\.\w+|\+?\d[\d\s().-]{8,}\d/;

/** « F O R M A T I O N » : un titre dont les lettres sont écartées. */
const serrer = (ligne: string): string => (/^(?:\S ){3,}\S$/.test(ligne.trim()) ? ligne.replace(/ /g, '') : ligne);

function rubriques(texte: string): Set<string> {
  const vues = new Set<string>();
  for (const brute of texte.split(/[\n\f]/)) {
    const ligne = serrer(brute).replace(/^[^\p{L}]+/u, '').trim();
    if (!/^\p{Lu}/u.test(ligne) || /[.,;!?]$/.test(ligne) || ligne.split(/\s+/).length > 6) continue;
    const t = plat(ligne).replace(ADJECTIFS, '');
    for (const [nom, forme] of Object.entries(RUBRIQUES)) if (forme.test(t)) vues.add(nom);
  }
  return vues;
}

function estCv(texte: string): boolean {
  const r = rubriques(texte);
  const [formation, experience] = [r.has('formation'), r.has('experience')];
  return (formation && experience) || ((formation || experience) && r.size >= (CONTACT.test(texte) ? 2 : 3));
}

const BONJOUR = /^\W*(?:madame|monsieur|mesdames|messieurs|cher|chere|bonjour|a qui de droit|a l'attention|dear|to whom|hello|estimad|sehr geehrte|gentil|egregi|spett|prezad|exm[oa]|geachte|beste)\b/m;
const AU_REVOIR = /salutations|cordialement|respectueusement|veuillez\s+(?:agreer|recevoir|accepter)|je vous prie|sincerely|\bregards\b|faithfully|respectfully|yours truly|atentamente|saludos|cordialmente|grussen|grußen|saluti|atenciosamente|hoogachtend|groet/;
export const MOTS_LETTRE = 80;

/** La nature d'un document, ou `null` s'il n'en montre pas assez pour le dire. Du plus sûr au moins sûr. */
export function reconnaitre(texte: string): Nature | null {
  const t = plat(texte);
  if (/projet integrateur/.test(t) && /programme d.{0,2}echanges? internationaux/.test(t)) return 'projet';
  if (/guide pour les contrats d.{0,2}etudes/.test(t)) return 'guide';
  if (/contrat d.{0,2}etudes hors.{0,2}quebec/.test(t) && /etablissement|registrariat|ecp/.test(t)) return 'contrat';
  if (rangees(texte) >= 2 && combien(t, BULLETIN) >= 3 && trimestres(texte).length > 0) return 'releve';
  const cv = estCv(texte);
  if (!cv && testLu(texte)) return 'test';
  if (!cv && BONJOUR.test(t) && AU_REVOIR.test(t) && mots(texte).length >= MOTS_LETTRE) return 'lettre';
  return cv ? 'cv' : null;
}

/* La langue d'un texte ---------------------------------------------------------------------------------------- */

const PETITS_MOTS: Record<string, string> = {
  fr: 'le la les des et du une dans pour sur avec est que qui mon mes je nous au aux ce cette par',
  en: 'the and of to in for with is that my i on at as be have from this by an are was',
  es: 'el los las y en una para con es mi por del como se al mis',
  de: 'der die das und ist mit fur ich von zu den ein eine im auf',
  it: 'il gli di che per con una sono della nel mio e alla',
  pt: 'o os e do da em um uma para com minha meu nao ao',
};
const LISTES = Object.entries(PETITS_MOTS).map(([l, m]) => [l, new Set(m.split(' '))] as const);
export const LANGUES: Record<string, string> = { fr: 'en français', en: 'en anglais', es: 'en espagnol', de: 'en allemand', it: 'en italien', pt: 'en portugais' };

/** La langue d'un texte (« fr », « en »…), ou `null` si elle n'est pas nette. */
export function langueDe(texte: string): string | null {
  const tous = mots(texte);
  const notes = LISTES.map(([l, m]) => [l, tous.filter((x) => m.has(x)).length] as const).sort((a, b) => b[1] - a[1]);
  return notes[0][1] >= 6 && notes[0][1] >= 1.5 * notes[1][1] ? notes[0][0] : null;
}

/* Ce qui doit y être ------------------------------------------------------------------------------------------ */

const lettresSeules = (t: string): string => plat(t).replace(/[^a-z]/g, '');

/** Le nom de l'étudiant est-il écrit dans le document ? `null` s'il n'a pas encore rempli son nom. */
export function porteLeNom(texte: string, nom: string, prenom: string): boolean | null {
  const cherches = [nom, prenom].map(lettresSeules);
  if (cherches.some((c) => c.length < 2)) return null;
  const t = lettresSeules(texte);
  return cherches.every((c) => t.includes(c));
}

/** Les mots qui ne disent pas de quelle université il s'agit. */
const COMMUNS = new Set(
  ('universite university universidad universidade universita universitat universiteit universitet universiti college school faculty engineering engineers institute institut instituto institution ' +
    'technology technologie technological technical technische technique techniques tekniska teknologi tecnologico tecnico tecnica science sciences national nationale nacional superieure superior ' +
    'ecole escola escuela ecoles ingenieurs ingenieur polytechnique politecnico politecnica polytech appliquees groupe pour city catholique the and des del von fur').split(' '),
);
/** Un nom courant que le nom publié ne contient pas. */
const AUSSI: Record<string, string> = { 'kaist-kr': 'korea advanced institute' };

/** Le texte nomme-t-il cette université : son nom, son sigle, ou ce qui la distingue des autres ? */
export function nomme(texte: string, universite: { id: string; nom: string }): boolean {
  const t = ` ${mots(texte).join(' ')} `;
  const a = (m: string) => t.includes(` ${m} `);
  const court = mots(universite.nom.split(/\s*[-(,]/)[0]);
  if (a(court.join(' ')) || (AUSSI[universite.id] && t.includes(AUSSI[universite.id]))) return true;
  const sigles = [...(universite.nom.match(/\b[A-ZÉ][A-ZÉ-]{2,}\b/g) ?? []), universite.id.split('-').length === 2 ? universite.id.split('-')[0] : ''];
  if (sigles.some((s) => s.length >= 3 && a(mots(s).join(' ')))) return true;
  const propres = court.filter((m) => m.length >= 4 && !COMMUNS.has(m));
  return propres.length > 0 && propres.every(a);
}
