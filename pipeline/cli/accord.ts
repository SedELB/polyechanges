/**
 * Accord de chaque version du critère avec les 120 paires jugées à l'aveugle (data/calibration/).
 *
 * Usage : npm run accord            (v1 et v2)
 *         npm run accord -- v1
 */
import { readFileSync } from 'node:fs';
import { accord, evaluer, type Jugement, type PaireJugee } from '../criterion/accord.js';
import { createLocalEmbedder } from '../criterion/embedder.js';
import { loadCriterion } from '../criterion/loadCriterion.js';
import { modelsDir } from '../criterion/modelsDir.js';

const lire = <T>(fichier: string): T => JSON.parse(readFileSync(`data/calibration/${fichier}`, 'utf8')) as T;

async function main(): Promise<void> {
  const paires = ['sample.json', 'sample-2.json'].flatMap((f) => lire<{ pairs: PaireJugee[] }>(f).pairs);
  const juges = Object.assign({}, ...['judgments.json', 'judgments-2.json'].map((f) => lire(f))) as Record<string, { judgment: Jugement }>;
  const versions = process.argv.length > 2 ? process.argv.slice(2) : ['v1', 'v2'];
  for (const version of versions) {
    const critere = loadCriterion(version);
    const resultats = await evaluer(critere, paires, await createLocalEmbedder(critere.params.model, modelsDir()));
    const juge = (id: string): Jugement => juges[id].judgment;
    const a = accord(resultats.map((r) => ({ calcule: r.calcule, juge: juge(r.pairId) })));
    const bonnes = resultats.filter((r) => r.pourcentage > 50 && ['elevee', 'moyenne'].includes(juge(r.pairId)));
    console.log(`${version} : accord ${a.accord} (kappa ${a.kappa}) sur ${resultats.length} paires ; ${bonnes.length} bonnes paires à plus de 50 %`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
