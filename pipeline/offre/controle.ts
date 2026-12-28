/** Contrôles d'une offre lue : la phrase officielle est bien dans sa page, et un résumé court montre ce qui cloche. */
import * as cheerio from 'cheerio';
import type { CoursHote } from '../../shared/mvp/index.js';
import { type Acces, net, type Phrase, snapshotText } from './lecteur.js';
import type { CoursOffre, FichierOffre, Preuve } from './modele.js';

/** Sans espaces, tirets, guillemets ni casse : deux écritures de la même phrase se comparent. */
const nu = (t: string): string => net(t).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Lit la page de la phrase et vérifie que chaque passage y est, mot pour mot. */
export async function prouver(acces: Pick<Acces, 'lire'>, phrase: Phrase): Promise<Preuve> {
  const page = await acces.lire(phrase.url);
  let texte = page.texte;
  if (/pdf/i.test(page.type) || page.corps.subarray(0, 5).toString('latin1') === '%PDF-') {
    texte = (await snapshotText(page.corps, 'application/pdf')).flat().join(' ');
  } else if (/html/i.test(page.type) || /<html/i.test(texte.slice(0, 3000))) {
    const $ = cheerio.load(texte);
    $('script, style').remove();
    // Un mot collé au suivant (« <b>Rules</b>For ») se compare quand même : les espaces ne comptent pas.
    texte = $.root().text();
  }
  const dans = nu(texte);
  for (const passage of phrase.texte.split('[…]')) {
    if (nu(passage) && !dans.includes(nu(passage))) throw new Error(`Cette phrase n'est pas dans ${phrase.url} : « ${net(passage)} »`);
  }
  return { url: phrase.url, consulteLe: page.consulteLe, texte: net(phrase.texte) };
}

const compter = <T>(liste: readonly T[], cle: (x: T) => string): string => {
  const n = new Map<string, number>();
  for (const x of liste) n.set(cle(x), (n.get(cle(x)) ?? 0) + 1);
  const tries = [...n].sort(([, a], [, b]) => b - a);
  return `${tries.slice(0, 9).map(([k, v]) => `${k} (${v})`).join(', ')}${tries.length > 9 ? `… ${tries.length} en tout` : ''}`;
};
const exemples = (l: readonly string[], n = 5): string => (l.length ? ` : ${l.slice(0, n).join(' | ')}${l.length > n ? ' …' : ''}` : '');

/** Résumé d'une lecture. `lus` : avant réunion ; `site` : les cours déjà comparés, dont le code et les crédits doivent concorder. */
export function resumer(offre: FichierOffre, lus: readonly CoursOffre[], ouvert: (c: CoursOffre) => boolean, site: readonly CoursHote[]): string[] {
  const { cours } = offre;
  const n = (f: (c: CoursOffre) => unknown): number => cours.filter(f).length;
  const titres = new Map<string, Set<string>>();
  for (const c of lus) titres.set(c.id, (titres.get(c.id) ?? new Set()).add(nu(c.titre)));
  const plusieurs = [...titres].filter(([, t]) => t.size > 1).map(([id]) => id);
  const parId = new Map(cours.map((c) => [c.id, c]));
  const communs = site.flatMap((s) => (parId.has(s.id) ? [{ s, c: parId.get(s.id)! }] : []));
  const titreDuSite = (s: CoursHote): string[] => [s.titre, s.titreOriginal, s.titreAnglais].flatMap((t) => (t ? [nu(t)] : []));
  const autreTitre = communs.filter(({ s, c }) => !titreDuSite(s).some((t) => t === nu(c.titre) || t === nu(c.titreOriginal)));
  const autresCredits = communs.filter(({ s, c }) => s.credits !== null && c.credits !== null && s.credits !== c.credits);
  const absents = site.filter((s) => !parId.has(s.id)).map((s) => s.id);
  const suspects = cours.filter((c) => /<\/?[a-z]|&[a-z]+;|\S@\S|\b(?:Prof|Dr|Mr|Ms)\.\s/i.test(`${c.titre} ${c.titreOriginal} ${c.departement}`));
  const sansLettre = cours.filter((c) => !/\p{L}/u.test(c.titre));
  const pas = Math.max(1, Math.floor(cours.length / 5));
  return [
    `${offre.universite} : ${lus.length} lignes lues, ${cours.length} cours, ${n(ouvert)} ${offre.catalogue ? 'proposés, ouverture non confirmée' : 'ouverts à un étudiant de bac en échange'}`,
    `  sessions : ${offre.sessions.map((s) => `${s} (${n((c) => c.sessions.includes(s))})`).join(', ')}`,
    `  cycle : bac ${n((c) => c.niveau === 'premier-cycle')}, supérieurs ${n((c) => c.niveau === 'cycles-superieurs')}, les deux ${n((c) => c.deuxCycles)}`,
    `  anglais ${n((c) => c.anglais)}, français ${n((c) => c.francais)}, avec heures ${n((c) => c.heures.some(Boolean))}, titre d'origine différent ${n((c) => c.titreOriginal !== c.titre)}`,
    `  crédits : ${compter(cours, (c) => String(c.credits))}`,
    `  types : ${compter(cours, (c) => String(c.type))}`,
    `  départements : ${compter(cours, (c) => c.departement)}`,
    `  plusieurs titres pour un code : ${plusieurs.length}${exemples(plusieurs)}`,
    `  déjà sur le site : ${communs.length} des ${site.length} retrouvés ; titre différent ${autreTitre.length}${exemples(autreTitre.map(({ s, c }) => `${s.id} « ${s.titreOriginal ?? s.titre} » / « ${c.titre} »`), 3)}`,
    `    crédits différents ${autresCredits.length}${exemples(autresCredits.map(({ s, c }) => `${s.id} ${s.credits}/${c.credits}`))} ; absents ${absents.length}${exemples(absents)}`,
    `  suspects (balise, courriel, « Prof. ») : ${suspects.length}${exemples(suspects.map((c) => `${c.id} ${c.titre}`), 3)} ; titres sans lettre : ${sansLettre.length}`,
    ...[0, 1, 2, 3, 4].flatMap((i) => (cours[i * pas] ? [`  au hasard : ${JSON.stringify(cours[i * pas])}`] : [])),
  ];
}
