/**
 * Les paires que personne n'a lues et que le moteur croit bonnes, et les ensembles de deux cours : la prochaine liste à faire
 * lire, la plus prometteuse d'abord. Rien d'ici ne va sur le site : une paire n'y est publiée qu'une fois lue par des juges.
 *
 * Usage : npm run candidats
 */
import { writeFileSync } from 'node:fs';
import { RELECTURE } from '../../mvp/config.js';
import { lireRelecture } from '../../mvp/partenaires/relecture.js';
import { TEXTE_MINIMUM } from '../analyse.js';
import { cleRecherche } from '../banc.js';
import { noterCorpus } from '../corpus.js';
import { meilleurEnsemble } from '../ensembles.js';
import { exemples } from '../exemples.js';
import { etatsNotions, lireMoteur, probabiliteDe } from '../moteur.js';

const SORTIE = 'data/appariement/candidats.json';
/** En dessous d'une chance sur cinq, une lecture coûte plus qu'elle ne rapporte ; à changer ici selon le temps disponible. */
const MINIMUM = 0.2;
/** Part des notions écrites à atteindre à deux : la médiane des paires que les juges ont dites « élevées ». */
const COUVERTURE = 0.5;

async function main(): Promise<void> {
  const moteur = lireMoteur();
  const c = await noterCorpus();
  const { poly, hotes, tableau: t, ressemblances: r } = c;
  const { lus } = exemples(lireRelecture(RELECTURE), poly.map((p) => p.sigle), hotes, c.page);
  const universites = hotes.map((h) => h.universite);
  const lue = new Set(lus.map((e) => `${e.p}|${e.h}`));
  const pourvues = new Set(lus.filter((e) => e.bonne).map((e) => cleRecherche(e, universites)));
  const cours = new Map<string, number[]>();
  universites.forEach((u, h) => cours.set(u, [...(cours.get(u) ?? []), h]));
  const nom = (h: number): { cours: string; titre: string } => ({ cours: hotes[h].id, titre: hotes[h].titre });
  const arrondi = (v: number): number => Math.round(v * 100) / 100;

  const paires = poly.flatMap((_, p) =>
    hotes.flatMap((hote, h) => {
      const probabilite = probabiliteDe(moteur, t, p, h);
      if (probabilite < MINIMUM || lue.has(`${p}|${h}`) || hote.textes.description.length + (hote.textes.plan ?? '').length < TEXTE_MINIMUM) return [];
      return [{ sigle: poly[p].sigle, universite: hote.universite, ...nom(h), probabilite: arrondi(probabilite), premiere: !pourvues.has(cleRecherche({ p, h }, universites)) }];
    }),
  );
  paires.sort((a, b) => b.probabilite - a.probabilite || a.sigle.localeCompare(b.sigle) || a.universite.localeCompare(b.universite) || a.cours.localeCompare(b.cours));

  const ensembles = poly.flatMap((x, p) =>
    [...cours].flatMap(([universite, siens]) => {
      if (pourvues.has(`${p}|${universite}`)) return [];
      const possibles = siens
        .map((h) => ({ h, probabilite: probabiliteDe(moteur, t, p, h) }))
        .filter((y) => y.probabilite >= moteur.seuils.possible)
        .sort((a, b) => b.probabilite - a.probabilite)
        .map(({ h }) => ({ h, notions: new Set(etatsNotions(moteur, t, r.debut[p], r.debut[p + 1], h).flatMap((e, i) => (e === 'ecrite' ? [i] : []))) }));
      const e = meilleurEnsemble(possibles, Math.ceil(COUVERTURE * x.notions.length));
      return e ? [{ sigle: x.sigle, universite, cours: e.cours.map(nom), notionsEcrites: e.notions.length, notions: x.notions.length }] : [];
    }),
  );
  const fichier = {
    methode:
      'Écrit par npm run candidats. « paires » : cours jamais lus par un juge, avec la chance que le moteur leur donne d’être équivalents ; « premiere » : ce cours de Poly n’a encore aucune équivalence dans cette université. « ensembles » : deux cours qui, à eux deux, écrivent au moins la moitié des notions. Ce sont des pistes à faire lire, pas des équivalences.',
    calculeLe: new Date().toISOString().slice(0, 10),
    paires,
    ensembles,
  };
  const ligne = (l: readonly unknown[]): string => (l.length === 0 ? '[]' : `[\n${l.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n ]`);
  writeFileSync(SORTIE, `{\n "methode": ${JSON.stringify(fichier.methode)},\n "calculeLe": "${fichier.calculeLe}",\n "paires": ${ligne(paires)},\n "ensembles": ${ligne(ensembles)}\n}\n`);
  const attendues = paires.reduce((n, x) => n + x.probabilite, 0);
  console.log(`${SORTIE} : ${paires.length} paires à lire (environ ${Math.round(attendues)} bonnes attendues), dont ${paires.filter((x) => x.premiere).length} pour un cours sans équivalence là-bas ; ${ensembles.length} ensembles de deux cours`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
