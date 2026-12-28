/**
 * Korea University : quelques cours de 1re année du classeur officiel d'automne 2026 ne sortent pas de la recherche du site.
 * Écrit `korea-classeur.json` avec ces cours, à côté des listes relevées dans le navigateur.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lireLignes } from '../../offre/universites/korea-kr.js';
import { readXlsx } from '../../readers/xlsx.js';
import { DOSSIER_COPIES } from '../copies.js';
import { CLASSEUR, lireSections, LISTES } from '../universites/korea.js';

const DOSSIER = 'data/raw/offre/korea-kr';
const index = JSON.parse(readFileSync(join(DOSSIER, 'index.json'), 'utf8')) as { url: string; sha256: string }[];
const fiche = index.find((f) => f.url.includes('articleNo=1587482') && f.url.includes('attachNo=324852'));
const fichier = fiche && readdirSync(DOSSIER).find((f) => f.startsWith(fiche.sha256));
if (!fichier) throw new Error('classeur d’automne 2026 absent : `npm run lire-offre korea-kr` le télécharge');
const [feuille] = await readXlsx(readFileSync(join(DOSSIER, fichier)));
const site = lireSections([join(DOSSIER_COPIES, LISTES[0]!)]);
const connus = new Set(site.map((s) => s.code));
const prefixe = (code: string): string => /^[A-Z]+/.exec(code)?.[0] ?? '';
const departements = new Map(site.filter((s) => s.trimestre === '2R').map((s) => [prefixe(s.code), s]));
const rangees = lireLignes(feuille!.rows).flatMap((l) => {
  const d = departements.get(prefixe(l.code));
  if (connus.has(l.code) || !d) return [];
  const type = { 전공필수: 'Major Required', 전공선택: 'Major Elective' }[l.categorie] ?? '';
  return [[`2026|2R|0136|${d.departement}|${l.code}|${l.groupe}`, [d.nomDepartement, l.titre, l.credits, l.cours, type, l.anglais ? '1' : '0', '0', 'Seoul']] as const];
});
writeFileSync(join(DOSSIER_COPIES, CLASSEUR), JSON.stringify(Object.fromEntries(rangees)));
console.log(`${rangees.length} sections ajoutées (${new Set(rangees.map(([c]) => c.split('|')[4])).size} cours)`);
