/**
 * Produit tous les fichiers de web/public/data/ (contrat shared/mvp) à partir des sources locales sourcées :
 * pages de Poly enregistrées, registre et transcriptions des grilles, faits MoveOn, cours des universités.
 * Aucun téléchargement ici : `npm run donnees:grilles` récupère les grilles.
 *
 * Usage : npm run donnees
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { estPubliee, FICHIERS, type FichierCorrespondances, type FichierOptions } from '../../../shared/mvp/index.js';
import { createLocalEmbedder } from '../../criterion/embedder.js';
import { loadCriterion } from '../../criterion/loadCriterion.js';
import { modelsDir } from '../../criterion/modelsDir.js';
import { ecrireJson, lireCopieEnregistree } from '../commun.js';
import {
  CONTROLE_GRILLES,
  CORRESPONDANCES_RESUME,
  CRITERE,
  CYCLES_SUP_FERMES,
  DOSSIER_COLLECTE_HOTES,
  DOSSIER_COPIES_HOTES,
  DOSSIER_SORTIE,
  DOSSIER_TRANSCRIPTIONS,
  LISTES_DE_SESSION,
  NOMBRE_COHORTES,
  NOTIONS_AJOUTEES,
  PAGE_LOG,
  PREUVE_NOTIONS,
  PROGRAMME_ACTIF,
  REGISTRE_GRILLES,
  RELECTURE,
  PARTENAIRES,
  UNIVERSITES,
  UNIVERSITES_RETENUES,
} from '../config.js';
import { lireCatalogue, titresTraduits } from '../../catalogue/titres.js';
import { ajouterCatalogue } from '../partenaires/ajoutCatalogue.js';
import { avecMemoire, calculerCorrespondances, coursComparables, fermeturesCyclesSup } from '../partenaires/correspondances.js';
import { lireCollecte, relireCopiesBrutes, versFichierCoursHotes } from '../partenaires/coursHotes.js';
import { rapportCorrespondances, type ResumeUniversite } from '../partenaires/rapportCorrespondances.js';
import { ajouterRelectures, empreintePaire, lireRelecture } from '../partenaires/relecture.js';
import { lireUniversites } from '../partenaires/universites.js';
import { dernieresCohortes, lireCheminements, versCohortes } from '../poly/cheminements.js';
import { rapportControle } from '../poly/controle.js';
import { grillesTranscrites } from '../poly/grilles.js';
import { coursDesGrilles, lireNotionsAjoutees, preuveNotions } from '../poly/notions.js';
import { anneeDesListes, coursDesListes, lireListes, listesDesSections } from '../poly/options.js';
import { lirePageCours } from '../poly/pageCours.js';
import { lireProgrammeActif } from '../poly/programmes.js';
import { lireRegistre } from '../poly/registreGrilles.js';

const sortie = (chemin: string): string => join(DOSSIER_SORTIE, chemin);

async function main(): Promise<void> {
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

  const universites = lireUniversites(PARTENAIRES);
  ecrireJson(sortie(FICHIERS.universites()), universites);
  console.log(`universités : ${universites.length} dans ${new Set(universites.map((u) => u.pays)).size} pays`);

  // Cours des universités ; le texte des fiches POSTECH est relu dans data/raw (hors git).
  const fermetures = fermeturesCyclesSup(JSON.parse(readFileSync(UNIVERSITES, 'utf8')), CYCLES_SUP_FERMES);
  const ferme = (u: string): boolean => fermetures.some((f) => f.universite === u);
  const collectes = await Promise.all(
    UNIVERSITES_RETENUES.map(async (u) => {
      const collecte = await relireCopiesBrutes(lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)), DOSSIER_COPIES_HOTES);
      return ajouterCatalogue(collecte, lireCatalogue(u), LISTES_DE_SESSION.has(u));
    }),
  );
  for (const c of collectes) {
    // Les titres traduits ne servent qu'à l'affichage : le calcul lit toujours les titres publiés.
    const fichier = versFichierCoursHotes(c, ferme(c.universite), titresTraduits(lireCatalogue(c.universite)));
    ecrireJson(sortie(FICHIERS.coursHotes(c.universite)), fichier);
  }
  console.log(`cours des universités : ${collectes.map((c) => `${c.universite} ${c.cours.length}`).join(', ')}`);

  // Notions (méthode M) des cours de grille : critère gelé, sinon data/mvp/notions-ajoutees.json.
  const critere = loadCriterion(CRITERE);
  const ajoutees = lireNotionsAjoutees(NOTIONS_AJOUTEES);
  const { poly, sansNotions, nonCompares } = coursDesGrilles(grilles, critere.notions, ajoutees, pageCours);
  writeFileSync(PREUVE_NOTIONS, preuveNotions(sansNotions, pageCours, PAGE_LOG));
  console.log(`notions : ${poly.length} cours de grille, ${sansNotions.length} sans notions (${PREUVE_NOTIONS})`);

  // Cours au choix : les listes officielles qui remplissent les sections vides des grilles.
  const listes = lireListes(pageLog);
  const options = coursDesListes(listes, pageCours, critere.notions, ajoutees);
  const fichierOptions: FichierOptions = {
    programme: PROGRAMME_ACTIF,
    annee: anneeDesListes(pageLog),
    source: { url: PAGE_LOG.url, consulteLe: PAGE_LOG.consulteLe },
    listes,
    cours: options.cours,
    sections: listesDesSections(grilles, listes),
  };
  ecrireJson(sortie(FICHIERS.options(PROGRAMME_ACTIF)), fichierOptions);
  const deGrille = new Set(poly.map((p) => p.sigle));
  const auChoix = options.compares.filter((p) => !deGrille.has(p.sigle));
  console.log(`cours au choix : ${options.cours.length} dans ${listes.length} listes, ${auChoix.length} comparés en plus des cours de grille`);

  // Correspondances (méthode M, critère gelé) : chaque cours de grille ou au choix qui a des notions, contre chaque cours
  // de l'université dont la description est publiée (sans les cycles supérieurs là où ils sont fermés au bac).
  const embedder = avecMemoire(await createLocalEmbedder(critere.params.model, modelsDir()));
  const relecture = lireRelecture(RELECTURE);
  const calculeLe = new Date().toISOString().slice(0, 10);
  const resumes: ResumeUniversite[] = [];
  for (const c of collectes) {
    const comparables = coursComparables(c, ferme(c.universite));
    const calculees = await calculerCorrespondances(
      [...poly, ...auChoix],
      comparables.cours,
      embedder,
      critere.params.detectThreshold,
      critere.params.nearSynonyms,
    );
    const hotes = new Map(comparables.cours.map((h) => [h.id, h]));
    const relues = ajouterRelectures(c.universite, calculees, relecture, (sigle, id) =>
      empreintePaire({ poly: pageCours.get(sigle)!.description ?? '', hote: hotes.get(id)! }),
    );
    const correspondances = relues.filter(estPubliee);
    const fichier: FichierCorrespondances = { universite: c.universite, critere: CRITERE, calculeLe, correspondances };
    ecrireJson(sortie(FICHIERS.correspondances(c.universite)), fichier);
    resumes.push({ universite: c.universite, total: c.cours.length, ...comparables, correspondances });
    console.log(`correspondances ${c.universite} : ${correspondances.length} paires (${comparables.cours.length} cours comparés)`);
  }
  writeFileSync(CORRESPONDANCES_RESUME, rapportCorrespondances(resumes, poly, auChoix, sansNotions, nonCompares, fermetures, critere.params));
  console.log(`résumé : ${CORRESPONDANCES_RESUME}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
