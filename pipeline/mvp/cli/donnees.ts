/**
 * Produit tous les fichiers de web/public/data/ (contrat shared/mvp) à partir des sources locales sourcées :
 * pages de Poly enregistrées, registre et transcriptions des grilles, faits MoveOn, cours des universités.
 * Aucun téléchargement ici : `npm run donnees:grilles` récupère les grilles.
 *
 * Usage : npm run donnees
 */
import { join } from 'node:path';
import { FICHIERS } from '../../../shared/mvp/index.js';
import { loadCriterion } from '../../criterion/loadCriterion.js';
import { writeFileSync } from 'node:fs';
import { ecrireJson, lireCopieEnregistree } from '../commun.js';
import {
  CONTROLE_GRILLES,
  CRITERE,
  DOSSIER_COLLECTE_HOTES,
  DOSSIER_SORTIE,
  DOSSIER_TRANSCRIPTIONS,
  NOMBRE_COHORTES,
  NOTIONS_AJOUTEES,
  PAGE_LOG,
  PREUVE_NOTIONS,
  PROGRAMME_ACTIF,
  REGISTRE_GRILLES,
  UNIVERSITES,
  UNIVERSITES_RETENUES,
} from '../config.js';
import { lireCollecte, versFichierCoursHotes } from '../partenaires/coursHotes.js';
import { lireUniversites } from '../partenaires/universites.js';
import { dernieresCohortes, lireCheminements, versCohortes } from '../poly/cheminements.js';
import { rapportControle } from '../poly/controle.js';
import { grillesTranscrites } from '../poly/grilles.js';
import { coursDesGrilles, lireNotionsAjoutees, preuveNotions } from '../poly/notions.js';
import { lirePageCours } from '../poly/pageCours.js';
import { lireProgrammeActif } from '../poly/programmes.js';
import { lireRegistre } from '../poly/registreGrilles.js';

const sortie = (chemin: string): string => join(DOSSIER_SORTIE, chemin);

function main(): void {
  const pageLog = lireCopieEnregistree(PAGE_LOG);

  const programmes = [lireProgrammeActif(pageLog, PAGE_LOG, PROGRAMME_ACTIF)];
  ecrireJson(sortie(FICHIERS.programmes()), programmes);
  console.log(`programmes : ${programmes.length} (${programmes.map((p) => p.nom).join(', ')})`);

  const cohortes = versCohortes(dernieresCohortes(lireCheminements(pageLog, PAGE_LOG.url), NOMBRE_COHORTES), PAGE_LOG);
  ecrireJson(sortie(FICHIERS.cohortes(PROGRAMME_ACTIF)), cohortes);
  console.log(`cohortes ${PROGRAMME_ACTIF} : ${cohortes.map((c) => `${c.id} (${c.concentrations.length})`).join(', ')}`);

  const registre = lireRegistre(REGISTRE_GRILLES);
  const pageCours = lirePageCours(pageLog, PAGE_LOG.url);
  const { grilles, ecarts, resume } = grillesTranscrites(registre.grilles, DOSSIER_TRANSCRIPTIONS, PROGRAMME_ACTIF, pageCours);
  for (const g of grilles) ecrireJson(sortie(FICHIERS.grille(g.programme, g.cohorte, g.concentration)), g);
  writeFileSync(CONTROLE_GRILLES, rapportControle(ecarts, resume, PAGE_LOG));
  console.log(`grilles ${PROGRAMME_ACTIF} : ${grilles.length} transcrites, ${ecarts.length} écarts notés dans ${CONTROLE_GRILLES}`);

  const universites = lireUniversites(UNIVERSITES, UNIVERSITES_RETENUES);
  ecrireJson(sortie(FICHIERS.universites()), universites);
  console.log(`universités : ${universites.map((u) => u.id).join(', ')}`);

  const collectes = UNIVERSITES_RETENUES.map((u) => lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)));
  for (const c of collectes) ecrireJson(sortie(FICHIERS.coursHotes(c.universite)), versFichierCoursHotes(c));
  console.log(`cours des universités : ${collectes.map((c) => `${c.universite} ${c.cours.length}`).join(', ')}`);

  // Notions (méthode M) des cours de grille : critère v1 gelé, sinon data/mvp/notions-ajoutees.json.
  const critere = loadCriterion(CRITERE);
  const ajoutees = lireNotionsAjoutees(NOTIONS_AJOUTEES);
  const { poly, sansNotions } = coursDesGrilles(grilles, critere.notions, ajoutees, pageCours);
  writeFileSync(PREUVE_NOTIONS, preuveNotions(sansNotions, pageCours, PAGE_LOG));
  console.log(`notions : ${poly.length} cours de grille, ${sansNotions.length} sans notions (${PREUVE_NOTIONS})`);
}

try {
  main();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
