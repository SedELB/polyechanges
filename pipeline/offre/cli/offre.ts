// Publie sur le site les offres collectées (`data/offre`) : `npm run offre`. N'utilise que des fichiers versionnés, sans rien
// télécharger ni recalculer : `npm run donnees` fait la même chose, mais demande des copies brutes qui ne sont pas dans git.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHIERS, type FichierCoursHotes } from '../../../shared/mvp/index.js';
import { ecrireJsonCompact } from '../../mvp/commun.js';
import { lireCatalogue, titresTraduits } from '../../catalogue/titres.js';
import { DOSSIER_SORTIE } from '../../mvp/config.js';
import { lireOffre, lireSemblables, universitesOffre } from '../modele.js';
import { versCoursLibres } from '../publier.js';
import { RAPPORT, rapportAJour } from '../rapport.js';

const MONTRES = 8;

for (const universite of universitesOffre()) {
  const offre = lireOffre(universite)!;
  const chemin = join(DOSSIER_SORTIE, FICHIERS.coursHotes(universite));
  const site = JSON.parse(readFileSync(chemin, 'utf8')) as FichierCoursHotes;
  // Le titre anglais que la liste officielle donne à un cours dont le site ne montrait que le titre d'origine et sa traduction.
  const titres = titresTraduits(lireCatalogue(universite), offre);
  site.cours = site.cours.map(({ id, code, titre, titreOriginal, titreAnglais, ...reste }) => {
    const lu = titres.get(id);
    const en = lu?.original === titreOriginal ? (lu?.en ?? titreAnglais) : titreAnglais;
    return { id, code, titre, ...(titreOriginal && { titreOriginal }), ...(en && { titreAnglais: en }), ...reste };
  });
  const libres = versCoursLibres(offre, site.cours, lireSemblables(universite));
  ecrireJsonCompact(chemin, { ...site, coursLibres: true });
  ecrireJsonCompact(join(DOSSIER_SORTIE, FICHIERS.coursLibres(universite)), libres);

  const offerts = libres.departements.flatMap((d) => d.cours);
  const codes = new Set([...offre.cours.map((c) => c.id), ...offerts.map((c) => c.id)]);
  const absents = site.cours.filter((c) => !codes.has(c.id)).map((c) => c.code);
  console.log(`${universite} : ${offre.cours.length} cours, ${offerts.length} proposés dans ${libres.departements.length} départements`);
  if (offerts.length === 0) console.log(`  Aucun cours proposé : regarde la règle de pipeline/offre/universites/${universite}.ts`);
  console.log(`  ${site.cours.length - absents.length} des ${site.cours.length} cours déjà sur le site retrouvés par leur code`);
  if (absents.length > 0) console.log(`  Absents de la liste : ${absents.slice(0, MONTRES).join(', ')}${absents.length > MONTRES ? `… et ${absents.length - MONTRES} autres` : ''}`);
}
writeFileSync(RAPPORT, rapportAJour(readFileSync(RAPPORT, 'utf8')));
