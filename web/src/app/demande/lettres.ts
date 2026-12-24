/**
 * Les lettres du formulaire : la police Helvetica de tous les lecteurs PDF, qui ne connaît que l'alphabet latin d'Europe
 * de l'Ouest. L'aperçu écrit le même texte que le PDF.
 */
const PONCTUATION = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const connue = (c: string): boolean => (c >= ' ' && c <= '~') || (c >= '¡' && c <= 'ÿ' && c !== '\u00ad') || PONCTUATION.includes(c);

/** Celles que ni la compatibilité ni le retrait des accents ne ramènent à une lettre connue. */
const PROCHES: Readonly<Record<string, string>> = {
  '〈': '<', '〉': '>', '《': '«', '》': '»', '\u00a0': ' ', '\u202f': ' ', '−': '-', '‐': '-', '‑': '-',
  đ: 'd', Đ: 'D', ł: 'l', Ł: 'L', ı: 'i', ħ: 'h', Ħ: 'H', ŋ: 'n', Ŋ: 'N', 'ə': 'e', Ə: 'E',
};

/** « Ⅱ » devient « II », « ş » devient « s » ; une lettre d'un autre alphabet disparaît. */
export function lettres(texte: string): string {
  return [...texte.normalize('NFC')]
    .map((c) => {
      if (connue(c)) return c;
      if (PROCHES[c]) return PROCHES[c];
      if (/\s/.test(c)) return ' ';
      return [...c.normalize('NFKD')].map((d) => (connue(d) ? d : (PROCHES[d] ?? ''))).join('');
    })
    .join('')
    .replace(/ {2,}/g, ' ');
}

/** Largeur des caractères d'Helvetica, en millièmes du corps, de l'espace au tilde. */
const LARGEURS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278,
  584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944,
  667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
/** Celles qui n'ont pas la largeur de leur lettre sans accent, ni celle d'un chiffre (556). */
const AUTRES = new Map(
  Object.entries({
    222: '‚‘’',
      260: '¦',
      278: '·ìíîï',
      333: '„ˆ‹“”˜›¡¨¯²³´¸¹',
      350: '•',
      365: 'º',
      370: 'ª',
      400: '°',
      500: 'Ÿ',
      537: '¶',
      584: '¬±×÷',
      611: '¿ßø',
      667: 'Þ',
      722: 'Ð',
      737: '©®',
      778: 'Ø',
      834: '¼½¾',
      889: 'æ',
      944: 'œ',
      1000: '…‰Œ—™Æ',
  }).flatMap(([l, signes]) => [...signes].map((c) => [c, Number(l)] as const)),
);

/** Largeur d'un texte (déjà passé par `lettres`), dans l'unité de `taille`. */
export function largeur(texte: string, taille: number): number {
  let total = 0;
  for (const c of texte) {
    const base = c.normalize('NFD').charCodeAt(0);
    total += AUTRES.get(c) ?? LARGEURS[base - 32] ?? 556;
  }
  return (total * taille) / 1000;
}

/** Coupe un texte aux espaces pour qu'il tienne en largeur ; un mot trop long est coupé lui aussi. */
export function couper(texte: string, taille: number, max: number): string[] {
  const lignes: string[] = [];
  let ligne = '';
  for (const mot of texte.split(' ')) {
    const suite = ligne === '' ? mot : `${ligne} ${mot}`;
    if (largeur(suite, taille) <= max) {
      ligne = suite;
      continue;
    }
    if (ligne !== '') lignes.push(ligne);
    ligne = '';
    for (const c of mot) {
      if (ligne !== '' && largeur(ligne + c, taille) > max) {
        lignes.push(ligne);
        ligne = '';
      }
      ligne += c;
    }
  }
  return ligne === '' ? lignes : [...lignes, ligne];
}

/** Garde les premières lignes ; la dernière finit par « … » s'il en manquait. */
export function limiter(lignes: string[], nombre: number, taille: number, max: number): string[] {
  if (lignes.length <= nombre) return lignes;
  let fin = lignes[nombre - 1];
  while (fin !== '' && largeur(`${fin}…`, taille) > max) fin = fin.slice(0, -1);
  return [...lignes.slice(0, nombre - 1), `${fin.trimEnd()}…`];
}
