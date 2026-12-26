/**
 * Explique une paire : probabilité, catégorie, confiance, chaque dimension et chaque notion, avec les phrases du cours. Affiche
 * seulement : certaines descriptions (POSTECH, celles qui nomment une personne) ne doivent pas être publiées.
 *
 * Usage : npm run expliquer -- <sigle> <universite> <code du cours>
 *         npm run expliquer -- <sigle> <universite>      (les 5 cours les plus probables)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LIBELLES_NON_COMPARE, raisonNonCompare, REGLE_JAMAIS_AU_CONTRAT } from '../../../shared/mvp/index.js';
import { DOSSIER_COLLECTE_HOTES, RELECTURE, UNIVERSITES } from '../../mvp/config.js';
import { lireCollecte } from '../../mvp/partenaires/coursHotes.js';
import { avisRetenu, lireRelecture } from '../../mvp/partenaires/relecture.js';
import { LIBELLES_CATEGORIES } from '../analyse.js';
import { lireSystemes } from '../charge.js';
import { chargerCollectes, noterCorpus, type CorpusNote } from '../corpus.js';
import { exemples } from '../exemples.js';
import { lireMoteur, probabiliteDe } from '../moteur.js';
import { analyserPaire } from '../paire.js';

const [sigle, universite, code] = process.argv.slice(2);
const pc = (v: number): string => `${Math.round(v * 100)} %`;

/** Un obstacle passe avant toute ressemblance : la paire n'est même pas notée. */
const incompatible = (raison: string): string => `${LIBELLES_CATEGORIES.incompatible} : ${raison}`;

function refusPoly({ page }: CorpusNote, sigle: string): string {
  const cours = page.get(sigle);
  const raison = cours && raisonNonCompare(cours);
  if (raison === 'jamais-au-contrat') return incompatible(`${sigle}. « ${REGLE_JAMAIS_AU_CONTRAT.texte} » (${REGLE_JAMAIS_AU_CONTRAT.source.url})`);
  return `${sigle} n'est pas un cours comparé${raison ? `. ${LIBELLES_NON_COMPARE[raison]}` : ''}`;
}

async function refusHote(universite: string, code: string): Promise<string> {
  const { collectes, fermetures } = await chargerCollectes([universite]);
  const garde = collectes[0].cours.some((c) => c.code === code);
  const collecte = lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${universite}.json`)).cours.some((c) => c.code === code);
  if (!garde && !collecte) return `${universite} n'a pas de cours ${code}`;
  if (!garde) {
    const phrase = fermetures.find((f) => f.universite === universite);
    return incompatible(`${code} est fermé aux étudiants de bac (cycles supérieurs)${phrase ? `. « ${phrase.citation} » (${phrase.source.url})` : ''}`);
  }
  return `${LIBELLES_CATEGORIES['information-insuffisante']} : ${code} n'a pas de description publiée que le moteur sache lire`;
}

async function main(): Promise<void> {
  if (!sigle || !universite) throw new Error('Usage : npm run expliquer -- <sigle> <universite> [code du cours]');
  const moteur = lireMoteur();
  const c = await noterCorpus();
  const p = c.poly.findIndex((x) => x.sigle === sigle);
  if (p < 0) throw new Error(refusPoly(c, sigle));
  const siens = c.hotes.flatMap((h, i) => (h.universite === universite ? [i] : []));
  if (siens.length === 0) throw new Error(`${universite} n'a pas de cours comparé`);
  const choisis = code ? siens.filter((h) => c.hotes[h].id === code) : [...siens].sort((a, b) => probabiliteDe(moteur, c.tableau, p, b) - probabiliteDe(moteur, c.tableau, p, a)).slice(0, 5);
  if (choisis.length === 0) throw new Error(await refusHote(universite, code));

  const relecture = lireRelecture(RELECTURE);
  const { lus } = exemples(relecture, c.poly.map((x) => x.sigle), c.hotes, c.page);
  const systeme = lireSystemes(JSON.parse(readFileSync(UNIVERSITES, 'utf8')))(universite);
  for (const h of choisis) {
    const lu = lus.find((e) => e.p === p && e.h === h);
    const a = await analyserPaire(c, moteur, p, h, { avis: lu?.avis, systeme });
    const relue = relecture.paires.find((x) => lu && x.sigle === sigle && x.universite === universite && x.coursHote === a.cours);
    console.log(`\n${a.sigle} ${c.page.get(sigle)!.titre}\n  <- ${a.universite}, ${a.cours} ${a.titre}\n  ${a.lien}`);
    console.log(`  ${LIBELLES_CATEGORIES[a.categorie]} : ${pc(a.probabilite)} de chances que des juges y voient une équivalence ; confiance ${a.confiance}`);
    console.log(relue ? `  Juges : ${relue.avis.map((x) => x.jugement).join(', ')}. ${avisRetenu(relue).raison}` : '  Aucun juge ne l’a lue.');
    for (const d of a.dimensions) {
      const poids = d.contribution === null ? 'vérifié à part' : `${d.contribution >= 0 ? '+' : ''}${d.contribution.toFixed(2)}`;
      console.log(`  - ${d.libelle} : ${d.etat} (${poids}). ${d.preuves.join(' ')}`);
    }
    for (const n of a.notions) console.log(`    ${{ ecrite: '[x]', evoquee: '[~]', 'non-mentionnee': '[ ]' }[n.etat]} ${n.fr}${n.passage ? ` : « ${n.passage} »` : ''}`);
    console.log(`  ${a.avertissement}`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
