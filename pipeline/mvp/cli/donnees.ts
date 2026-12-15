/**
 * Produit tous les fichiers de web/public/data/ (contrat shared/mvp) à partir des sources locales sourcées :
 * pages de Poly enregistrées, registre et transcriptions des grilles, faits MoveOn, cours des universités.
 * Aucun téléchargement ici : `npm run donnees:grilles` récupère les grilles.
 *
 * Usage : npm run donnees
 */
import { join } from 'node:path';
import { FICHIERS } from '../../../shared/mvp/index.js';
import { ecrireJson, lireCopieEnregistree } from '../commun.js';
import { DOSSIER_SORTIE, NOMBRE_COHORTES, PAGE_LOG, PROGRAMME_ACTIF } from '../config.js';
import { dernieresCohortes, lireCheminements, versCohortes } from '../poly/cheminements.js';
import { lireProgrammeActif } from '../poly/programmes.js';

const sortie = (chemin: string): string => join(DOSSIER_SORTIE, chemin);

function main(): void {
  const pageLog = lireCopieEnregistree(PAGE_LOG);

  const programmes = [lireProgrammeActif(pageLog, PAGE_LOG, PROGRAMME_ACTIF)];
  ecrireJson(sortie(FICHIERS.programmes()), programmes);
  console.log(`programmes : ${programmes.length} (${programmes.map((p) => p.nom).join(', ')})`);

  const cohortes = versCohortes(dernieresCohortes(lireCheminements(pageLog, PAGE_LOG.url), NOMBRE_COHORTES), PAGE_LOG);
  ecrireJson(sortie(FICHIERS.cohortes(PROGRAMME_ACTIF)), cohortes);
  console.log(`cohortes ${PROGRAMME_ACTIF} : ${cohortes.map((c) => `${c.id} (${c.concentrations.length})`).join(', ')}`);
}

try {
  main();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
