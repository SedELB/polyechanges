/** Lecture d'un PDF par la position des mots : colonnes, lignes et paragraphes reconstitués. */
import { getDocumentProxy } from 'unpdf';

export interface Mot {
  t: string;
  x: number;
  y: number;
  l: number;
  h: number;
}
export interface LignePdf {
  t: string;
  x: number;
  y: number;
  /** Taille du premier mot. */
  h: number;
}

/** La ponctuation écrite dans une autre police arrive en un seul morceau, « ( ) » : chaque signe reprend sa place. */
export function separer(m: Mot): Mot[] {
  if (!/^[^\p{L}\p{N}]+$/u.test(m.t) || !/\S\s+\S/.test(m.t)) return [m];
  const signe = m.h * 0.35;
  const dernier = Math.max(1, m.t.trimEnd().length - 1);
  return [...m.t.matchAll(/\S+/g)].map((s) => ({ ...m, t: s[0], x: m.x + (s.index / dernier) * Math.max(0, m.l - signe), l: signe * s[0].length }));
}

export async function pagesPdf(corps: Buffer): Promise<{ largeur: number; hauteur: number; mots: Mot[] }[]> {
  const doc = await getDocumentProxy(new Uint8Array(corps), { verbosity: 0 });
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { items } = await page.getTextContent();
    const [, , largeur, hauteur] = page.view as [number, number, number, number];
    const mots = items.flatMap((i) =>
      'str' in i && i.str.trim() ? separer({ t: i.str.replace(/\0/g, ''), x: i.transform[4] as number, y: i.transform[5] as number, l: i.width, h: i.height }) : [],
    );
    pages.push({ largeur, hauteur, mots });
    page.cleanup();
  }
  await doc.cleanup();
  return pages;
}

const largeurSigne = (c: string): number => (/[가-힣一-龥]/.test(c) ? 1 : c === ' ' ? 0.5 : /[\p{L}\p{N}]/u.test(c) ? 0.55 : 0.35);

/** Un signe posé au milieu d'un morceau de texte (« 국내봉사 » dans « ( ) ») le coupe à la bonne place. */
export function intercaler(ligne: readonly Mot[]): Mot[] {
  const sortie: Mot[] = [];
  for (const m of ligne) {
    const p = sortie.at(-1);
    const dedans = p && m.x > p.x + p.h * 0.4 && m.x + m.l < p.x + p.l - p.h * 0.3 && /^[^\p{L}\p{N}]+$/u.test(m.t.trim());
    if (!dedans) {
      sortie.push(m);
      continue;
    }
    const signes = [...p.t];
    const echelle = p.l / signes.reduce((s, c) => s + largeurSigne(c), 0);
    let [x, rang, mieux] = [p.x, 1, Infinity];
    const ouvrant = /^[(<[{‘“「『〈《]/.test(m.t);
    for (let i = 0; i < signes.length - 1; i++) {
      x += largeurSigne(signes[i]!) * echelle;
      // Une parenthèse ouvrante suit une espace, une fermante la précède : à distance proche, cette place l'emporte.
      const naturel = ouvrant ? signes[i] === ' ' : signes[i + 1] === ' ';
      const ecart = Math.abs(x - m.x) - (naturel ? p.h * 0.9 : 0);
      if (ecart < mieux) [mieux, rang] = [ecart, i + 1];
    }
    const suite = signes.slice(rang).join('');
    sortie.pop();
    sortie.push({ ...p, t: signes.slice(0, rang).join('').trimEnd() + (ouvrant && signes[rang - 1] === ' ' ? ' ' : ''), l: m.x - p.x }, m);
    if (suite.trim()) sortie.push({ ...p, t: suite.trimStart(), x: suite.startsWith(' ') ? m.x + m.l + p.h * 0.3 : m.x + m.l, l: p.x + p.l - m.x - m.l });
  }
  return sortie;
}

/** Les mots d'une colonne, réunis par ligne ; l'espace entre deux mots vient de leur distance. */
export function enLignes(mots: readonly Mot[], tolerance = 3): LignePdf[] {
  const visibles = mots.filter((m) => m.h >= 2);
  const lignes: Mot[][] = [];
  for (const m of visibles.filter((m) => m.h >= 7).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const derniere = lignes.at(-1);
    if (derniere && Math.abs(derniere[0]!.y - m.y) <= tolerance) derniere.push(m);
    else lignes.push([m]);
  }
  // Un exposant (« 20th ») rejoint la ligne la plus proche.
  for (const m of visibles.filter((m) => m.h < 7)) {
    const proche = lignes.filter((l) => Math.abs(l[0]!.y - m.y) <= 6).sort((a, b) => Math.abs(a[0]!.y - m.y) - Math.abs(b[0]!.y - m.y))[0];
    if (proche) proche.push(m);
  }
  return lignes.map((mots) => {
    let l = mots;
    l = intercaler(l.sort((a, b) => a.x - b.x));
    let t = '';
    let fin = -Infinity;
    for (const m of l) {
      t += (t && m.x - fin > m.h * 0.18 && !t.endsWith(' ') ? ' ' : '') + m.t;
      fin = m.x + m.l;
    }
    const premier = l[0]!;
    return { t: t.replace(/\s+/g, ' ').trim(), x: premier.x, y: mots[0]!.y, h: premier.h };
  });
}

/** Combien de fois chaque mot est écrit en entier : cela dit si « proc- » + « ess », ou « 봉 » + « 사활동 », est un seul mot. */
export function vocabulaire(textes: Iterable<string>): Map<string, number> {
  const mots = new Map<string, number>();
  for (const t of textes) for (const m of t.toLowerCase().matchAll(/[a-z]+(?:-[a-z]+)*|[가-힣]+/g)) mots.set(m[0], (mots.get(m[0]) ?? 0) + 1);
  return mots;
}

const PARTICULE = /^(?:과|와|을|를|이|가|은|는|의|에|로|도|만|며|고|다|들|한|할|함|된|될|됨|인|적|성)(?=[\s,.)]|$)|^(?:으로|에서|에게|하는|하고|하여|하며|한다|된다|이다|있다|되는|되고|되어|이며|이고|적인|적으로|들을|들의|들이|들은|시킨다|습니다|합니다)/;

/** Un mot coréen coupé en fin de ligne : le mot entier existe ailleurs, plus souvent que ses morceaux. */
function motCoupe(fin: string, debut: string, mots: ReadonlyMap<string, number>): boolean {
  const n = (m: string): number => mots.get(m) ?? 0;
  const entier = n(fin + debut);
  if (entier > 0) return entier * 3 >= Math.min(n(fin), n(debut));
  return n(fin) <= 1 && n(debut) <= 1 && fin.length <= 4;
}

/** Réunit les lignes d'un paragraphe : césures anglaises et coréennes recollées, particules rattachées à leur mot. */
export function recoller(lignes: readonly string[], mots: ReadonlyMap<string, number>): string {
  let t = '';
  for (const l of lignes) {
    const cesure = /([A-Za-z]+(?:-[A-Za-z]+)*)-$/.exec(t);
    const suite = /^[a-z]+/.exec(l)?.[0];
    const fin = /[가-힣]+$/.exec(t)?.[0];
    const debut = /^[가-힣]+/.exec(l)?.[0];
    if (cesure && suite) {
      const avant = cesure[1]!.toLowerCase();
      const garder = (mots.get(`${avant}-${suite}`) ?? 0) > (mots.get(`${avant}${suite}`) ?? 0);
      t = (garder ? t : t.slice(0, -1)) + l;
    } else if (/[가-힣]-$/.test(t) && debut) t = t.slice(0, -1) + l;
    else if (fin && debut && (PARTICULE.test(l) || motCoupe(fin, debut, mots))) t += l;
    else t += (t ? ' ' : '') + l;
  }
  return t.trim();
}
