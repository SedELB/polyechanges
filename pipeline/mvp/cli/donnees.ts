/**
 * Produit tous les fichiers de web/public/data/ (contrat shared/mvp) à partir des sources locales sourcées :
 * pages de Poly enregistrées, registre et transcriptions des grilles, faits MoveOn, cours des universités.
 * Aucun téléchargement ici : `npm run donnees:grilles` récupère les grilles.
 *
 * Usage : npm run donnees
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { abreger, estPubliee, FICHIERS, type Correspondance, type FichierCorrespondances, type FichierOptions, type Relecture, SEUIL_PUBLICATION } from '../../../shared/mvp/index.js';
import { appliquerComparaisons, lireComparaisons } from '../../appariement/comparaisons.js';
import { chargerCollectes, chargerPoly, coursLus, polyLus } from '../../appariement/corpus.js';
import { etatsNotions, lireMoteur, probabiliteDe } from '../../appariement/moteur.js';
import { raisonsDe } from '../../appariement/raisons.js';
import { comparerNotions } from '../../appariement/ressemblances.js';
import { calculerSignaux } from '../../appariement/signaux.js';
import { createLocalEmbedder } from '../../criterion/embedder.js';
import { loadCriterion } from '../../criterion/loadCriterion.js';
import { avecDisque } from '../../criterion/memoireVecteurs.js';
import { modelsDir } from '../../criterion/modelsDir.js';
import { ecrireJson, ecrireJsonCompact, lireCopieEnregistree } from '../commun.js';
import {
  CONTROLE_GRILLES,
  CORRESPONDANCES_RESUME,
  CRITERE,
  DOSSIER_SORTIE,
  DOSSIER_TRANSCRIPTIONS,
  DOSSIER_VECTEURS,
  NOMBRE_COHORTES,
  PAGE_LOG,
  PREUVE_NOTIONS,
  PROGRAMME_ACTIF,
  REGISTRE_GRILLES,
  RELECTURE,
  TITRES_SEMBLABLES,
  PARTENAIRES,
} from '../config.js';
import { lireCatalogue, titresTraduits } from '../../catalogue/titres.js';
import { coursComparables, versCorrespondances } from '../partenaires/correspondances.js';
import { versFichierCoursHotes } from '../partenaires/coursHotes.js';
import { lireOffre, lireSemblables } from '../../offre/modele.js';
import { versCoursLibres } from '../../offre/publier.js';
import { rapportCorrespondances, type ResumeUniversite } from '../partenaires/rapportCorrespondances.js';
import { marquerPlusProches, proximites } from '../partenaires/plusProche.js';
import { ajouterRelectures, empreintePaire, lireRelecture } from '../partenaires/relecture.js';
import { lireTitresSemblables, pairesDeTitres, pairesReprises } from '../partenaires/titresSeuls.js';
import { lireUniversites } from '../partenaires/universites.js';
import { dernieresCohortes, lireCheminements, versCohortes } from '../poly/cheminements.js';
import { rapportControle } from '../poly/controle.js';
import { grillesTranscrites } from '../poly/grilles.js';
import { preuveNotions } from '../poly/notions.js';
import { anneeDesListes, listesDesSections } from '../poly/options.js';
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
  ecrireJsonCompact(sortie(FICHIERS.universites()), universites);
  console.log(`universités : ${universites.length} dans ${new Set(universites.map((u) => u.pays)).size} pays`);

  // Cours des universités ; le texte des fiches POSTECH est relu dans data/raw (hors git).
  const { collectes, fermetures, ferme } = await chargerCollectes();
  for (const c of collectes) {
    // Les titres traduits ne servent qu'à l'affichage : le calcul lit toujours les titres publiés.
    const offre = lireOffre(c.universite);
    const fichier = versFichierCoursHotes(c, ferme(c.universite), titresTraduits(lireCatalogue(c.universite), offre));
    ecrireJsonCompact(sortie(FICHIERS.coursHotes(c.universite)), offre ? { ...fichier, coursLibres: true } : fichier);
    if (offre) ecrireJsonCompact(sortie(FICHIERS.coursLibres(c.universite)), versCoursLibres(offre, fichier.cours, lireSemblables(c.universite)));
  }
  console.log(`cours des universités : ${collectes.map((c) => `${c.universite} ${c.cours.length}`).join(', ')}`);

  // Notions (méthode M) des cours de grille : critère gelé, sinon data/mvp/notions-ajoutees.json.
  const critere = loadCriterion(CRITERE);
  const { poly, sansNotions, nonCompares, listes, options, auChoix } = chargerPoly(pageLog, pageCours, grilles, critere);
  writeFileSync(PREUVE_NOTIONS, preuveNotions(sansNotions, pageCours, PAGE_LOG));
  console.log(`notions : ${poly.length} cours de grille, ${sansNotions.length} sans notions (${PREUVE_NOTIONS})`);

  // Cours au choix : les listes officielles qui remplissent les sections vides des grilles.
  const fichierOptions: FichierOptions = {
    programme: PROGRAMME_ACTIF,
    annee: anneeDesListes(pageLog),
    source: { url: PAGE_LOG.url, consulteLe: PAGE_LOG.consulteLe },
    listes,
    cours: options.cours,
    sections: listesDesSections(grilles, listes),
  };
  ecrireJsonCompact(sortie(FICHIERS.options(PROGRAMME_ACTIF)), fichierOptions);
  const deGrille = new Set([...poly.map((p) => p.sigle), ...sansNotions]);
  console.log(`cours au choix : ${options.cours.length} dans ${listes.length} listes, ${auChoix.length} comparés en plus des cours de grille`);

  // Correspondances (méthode M, critère gelé) : chaque cours de grille ou au choix qui a des notions, contre chaque cours
  // de l'université dont la description est publiée (sans les cycles supérieurs là où ils sont fermés au bac).
  const notionsDe = new Map([...poly, ...auChoix].map((p) => [p.sigle, p.notions.map((n) => ({ id: n.id, libelle: n.fr }))]));
  const embedder = avecDisque(await createLocalEmbedder(critere.params.model, modelsDir()), DOSSIER_VECTEURS);
  const relecture = lireRelecture(RELECTURE);
  const titres = lireTitresSemblables(TITRES_SEMBLABLES);
  const charges = new Map([...poly, ...auChoix].map((p) => [p.sigle, p.charge]));
  for (const c of grilles.flatMap((g) => g.cours)) if (sansNotions.includes(c.sigle)) charges.set(c.sigle, { credits: c.credits, heures: c.heures });
  const calculeLe = new Date().toISOString().slice(0, 10);
  const resumes: ResumeUniversite[] = [];
  // Toutes les universités d'un coup : chaque notion n'est comparée qu'une fois à chaque passage.
  const tous = coursLus({ collectes, ferme });
  const compares = [...poly, ...auChoix];
  const ressemblances = await comparerNotions(compares, tous.map((h) => h.textes), embedder);
  // Le moteur range les paires de même avis et dit quelles notions il y trouve ; il n'en publie aucune et ne change aucun avis.
  const moteur = lireMoteur();
  const { paires: comparaisons } = lireComparaisons();
  const signaux = await calculerSignaux(polyLus(compares, pageCours), tous, ressemblances, embedder);
  const rangPoly = new Map(compares.map((p, i) => [p.sigle, i]));
  const rangHote = new Map(tous.map((h, i) => [`${h.universite} ${h.id}`, i]));
  const selonLeMoteur = (universite: string, x: Correspondance & { relecture: Relecture }): Pick<Correspondance, 'compatibilite' | 'notions' | 'moinsSur'> => {
    const p = rangPoly.get(x.sigle);
    const h = rangHote.get(`${universite} ${x.coursHote}`);
    if (x.titreSeul || p === undefined || h === undefined) return {};
    const probabilite = probabiliteDe(moteur, signaux, p, h);
    const { description, plan } = tous[h].textes;
    return {
      compatibilite: Math.round(probabilite * 1000) / 1000,
      ...raisonsDe(
        {
          etats: etatsNotions(moteur, signaux, ressemblances.debut[p], ressemblances.debut[p + 1], h),
          notions: notionsDe.get(x.sigle)!,
          relecture: x.relecture,
          probabilite,
          longueur: description.length + (plan ?? '').length,
        },
        moteur.seuils,
      ),
    };
  };
  for (const c of collectes) {
    const comparables = coursComparables(c, ferme(c.universite));
    const calculees = versCorrespondances(
      compares,
      comparables.cours,
      ressemblances,
      tous.findIndex((h) => h.universite === c.universite),
      critere.params.detectThreshold,
      critere.params.nearSynonyms,
    );
    const hotes = new Map(comparables.cours.map((h) => [h.id, h]));
    const empreinteDe = (sigle: string, id: string): string => empreintePaire({ poly: pageCours.get(sigle)!.description ?? '', hote: hotes.get(id)! });
    const relues = ajouterRelectures(c.universite, calculees, relecture, empreinteDe);
    const deTitres = pairesDeTitres(
      c.universite,
      c.cours.map((h) => ({ code: h.code, titre: h.titre, charge: { credits: h.credits, heures: h.heures }, decrit: h.description !== null })),
      charges,
      titres,
    );
    const toutes = marquerPlusProches([...relues, ...deTitres], await proximites(compares, comparables.cours, embedder));
    const publiees = [...toutes, ...pairesReprises(toutes, charges, titres)].filter(estPubliee);
    const { paires: correspondances, perimees } = appliquerComparaisons(
      c.universite,
      publiees.flatMap((x) => (x.relecture ? [{ ...x, ...selonLeMoteur(c.universite, { ...x, relecture: x.relecture }) }] : [])),
      comparaisons,
      empreinteDe,
    );
    for (const p of perimees) console.warn(`${c.universite} : comparaison ${p.sigle} ${p.devant}/${p.derriere} laissée de côté, une description a changé`);
    const nonRelues = publiees.length - correspondances.length;
    const ecrirePaires = (chemin: string, paires: Correspondance[]): void => {
      const fichier: FichierCorrespondances = { universite: c.universite, critere: CRITERE, calculeLe, correspondances: paires };
      ecrireJsonCompact(sortie(chemin), abreger(fichier, (sigle) => notionsDe.get(sigle) ?? []));
    };
    ecrirePaires(FICHIERS.correspondances(c.universite), correspondances.filter((x) => deGrille.has(x.sigle)));
    ecrirePaires(FICHIERS.correspondancesAuChoix(c.universite), correspondances.filter((x) => !deGrille.has(x.sigle)));
    resumes.push({ universite: c.universite, total: c.cours.length, ...comparables, correspondances });
    console.log(`correspondances ${c.universite} : ${correspondances.length} paires (${comparables.cours.length} cours comparés)${nonRelues ? `, ${nonRelues} paires à ${SEUIL_PUBLICATION} % et plus laissées de côté : pas encore relues` : ''}`);
  }
  writeFileSync(CORRESPONDANCES_RESUME, rapportCorrespondances(resumes, poly, auChoix, sansNotions, nonCompares, fermetures, critere.params));
  console.log(`résumé : ${CORRESPONDANCES_RESUME}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
