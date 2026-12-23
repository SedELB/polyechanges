/**
 * Reprend les cours donnés en anglais des universités d'Asie et d'Europe déjà lues par le premier site (branche `nuit/partenaires`) :
 * `npm run cours-repris`. Aucun téléchargement. Écrit data/mvp/cours-hotes/<universite>.json.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ecrireJson } from '../commun.js';
import { DESCRIPTIONS_NOMINATIVES, DOSSIER_COLLECTE_HOTES, TEXTES_HORS_GIT, UNIVERSITES_REPRISES, UNIVERSITES_REPRISES_EUROPE } from '../config.js';
import { ajouterTextesHorsGit, type TextesHorsGit } from '../partenaires/copies.js';
import { type CoursPremierSite, reprendre } from '../partenaires/reprise.js';

const EXPORT = 'nuit/partenaires:site/public/data/host-courses.json';

const cours = JSON.parse(execFileSync('git', ['show', EXPORT], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as CoursPremierSite[];
const horsGit: TextesHorsGit = {};
for (const universite of [...UNIVERSITES_REPRISES, ...UNIVERSITES_REPRISES_EUROPE]) {
  const collecte = reprendre(universite, cours);
  for (const code of DESCRIPTIONS_NOMINATIVES[universite] ?? []) {
    const c = collecte.cours.find((x) => x.code === code);
    if (!c?.description?.texte) throw new Error(`${universite} ${code} : description nominative introuvable`);
    const { texte, plan, ...reste } = c.description;
    horsGit[`${universite} ${code}`] = { texte, plan: plan ?? null };
    c.description = reste;
  }
  ecrireJson(join(DOSSIER_COLLECTE_HOTES, `${universite}.json`), collecte);
  const nombre = (langue: string): number => collecte.cours.filter((c) => c.description?.langue === langue).length;
  console.log(`${universite} : ${collecte.cours.length} cours, ${nombre('en')} décrits en anglais, ${nombre('zh')} en chinois seulement`);
}
ajouterTextesHorsGit(TEXTES_HORS_GIT, horsGit);
