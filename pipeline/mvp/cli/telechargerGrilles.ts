/**
 * Télécharge les grilles PDF des 5 dernières cohortes de LOG (liens de la page du programme enregistrée), garde chaque
 * copie brute dans data/raw/poly-grilles/<sha256>.pdf et écrit le registre versionné data/mvp/grilles-LOG.json
 * (adresse, date de consultation, empreinte). Une requête à la fois, 3 s au moins entre deux, robots.txt respecté.
 *
 * Usage : npm run donnees:grilles
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPoliteFetcher } from '../../fetch/politeFetch.js';
import { ecrireJson, lireCopieEnregistree, sha256 } from '../commun.js';
import { DOSSIER_GRILLES_PDF, NOMBRE_COHORTES, PAGE_LOG, REGISTRE_GRILLES } from '../config.js';
import { dernieresCohortes, lireCheminements } from '../poly/cheminements.js';
import type { GrilleTelechargee, RegistreGrilles } from '../poly/registreGrilles.js';

async function main(): Promise<void> {
  const cohortes = dernieresCohortes(lireCheminements(lireCopieEnregistree(PAGE_LOG), PAGE_LOG.url), NOMBRE_COHORTES);
  const fetcher = createPoliteFetcher();
  mkdirSync(DOSSIER_GRILLES_PDF, { recursive: true });
  const grilles: GrilleTelechargee[] = [];
  for (const cohorte of cohortes) {
    for (const lien of cohorte.grilles) {
      const consulteLe = new Date().toISOString();
      const reponse = await fetcher.get(lien.url);
      if (!reponse.body.subarray(0, 5).toString('latin1').startsWith('%PDF-')) {
        throw new Error(`${lien.url} n'a pas renvoyé un PDF (${reponse.contentType})`);
      }
      const empreinte = sha256(reponse.body);
      const fichier = join(DOSSIER_GRILLES_PDF, `${empreinte}.pdf`).replaceAll('\\', '/');
      if (!existsSync(fichier)) writeFileSync(fichier, reponse.body);
      grilles.push({
        cohorte: cohorte.id,
        concentration: lien.concentrationId,
        nom: lien.nom,
        url: lien.url,
        consulteLe,
        sha256: empreinte,
        fichier,
      });
      console.log(`${cohorte.id} ${lien.nom} : ${reponse.body.length} octets, ${empreinte.slice(0, 12)}`);
    }
  }
  const registre: RegistreGrilles = { page: { url: PAGE_LOG.url, consulteLe: PAGE_LOG.consulteLe }, grilles };
  ecrireJson(REGISTRE_GRILLES, registre);
  console.log(`${grilles.length} grilles → ${REGISTRE_GRILLES}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
