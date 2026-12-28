// Offre de cours complète d'une ou de plusieurs universités : `npm run lire-offre -- <identifiant> [<identifiant>…]`. Les pages
// brutes, qui peuvent nommer des professeurs, restent dans data/raw (hors git) ; une page déjà gardée n'est pas téléchargée de nouveau.
// `--hors-ligne` : relit seulement les pages gardées sur ce poste.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHIERS, type FichierCoursHotes } from '../../../shared/mvp/index.js';
import { DOSSIER_SORTIE } from '../../mvp/config.js';
import { prouver, resumer } from '../controle.js';
import { accesOfficiel, estLecteur, reunir, type UniversiteOffre } from '../lecteur.js';
import { DOSSIER_OFFRE, fichierOffre, texteOffre } from '../modele.js';

const horsLigne = process.argv.includes('--hors-ligne');

async function lireUniversite(id: string): Promise<void> {
  const fichier = new URL(`../universites/${id}.ts`, import.meta.url);
  if (!existsSync(fichier)) throw new Error(`aucun lecteur : écris pipeline/offre/universites/${id}.ts`);
  const { default: lecteur } = (await import(fichier.href)) as { default: UniversiteOffre };
  if (!estLecteur(lecteur) || lecteur.universite !== id) throw new Error(`pipeline/offre/universites/${id}.ts n'exporte pas le lecteur de ${id}`);
  const acces = accesOfficiel(id, lecteur, horsLigne);
  const lus = await lecteur.collecter(acces);
  if (lus.length === 0) throw new Error('aucun cours lu : la page a peut-être changé');
  const consulteLe = acces.derniere();
  const offre = fichierOffre.parse({
    universite: id,
    source: { url: lecteur.page, consulteLe },
    ...(lecteur.catalogue && { catalogue: lecteur.catalogue }),
    ...(lecteur.regle && { regle: await prouver(acces, lecteur.regle) }),
    ...(lecteur.langue && { langue: await prouver(acces, lecteur.langue) }),
    sessions: [...lecteur.sessions].sort(),
    cours: reunir(lus),
  });
  const chemin = join(DOSSIER_SORTIE, FICHIERS.coursHotes(id));
  const site = existsSync(chemin) ? (JSON.parse(readFileSync(chemin, 'utf8')) as FichierCoursHotes).cours : [];
  const inconnues = [...new Set(offre.cours.flatMap((c) => c.sessions))].filter((s) => !offre.sessions.includes(s));
  if (inconnues.length > 0) throw new Error(`sessions pas annoncées par le lecteur : ${inconnues.join(', ')}`);
  writeFileSync(join(DOSSIER_OFFRE, `${id}.json`), texteOffre(offre));
  console.log(resumer(offre, lus, lecteur.ouvert, site).join('\n'));
}

const demandees = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (demandees.length === 0) throw new Error('Donne au moins un identifiant : npm run lire-offre -- ncku-tw');
const resultats = await Promise.allSettled(demandees.map(lireUniversite));
resultats.forEach((r, i) => {
  if (r.status === 'rejected') console.error(`${demandees[i]} : ${r.reason instanceof Error ? r.reason.message.slice(0, 1500) : String(r.reason)}`);
});
if (resultats.some((r) => r.status === 'rejected')) process.exitCode = 1;
