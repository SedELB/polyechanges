/**
 * L'offre d'une université dont le corpus (`npm run corpus:construire`, ou `corpus:recuperer`) a déjà tous les cours : la base
 * remplace le téléchargement. Les pages officielles qui disent qui a le droit de les prendre restent lues par `acces`.
 */
import { existsSync } from 'node:fs';
import Database from 'better-sqlite3';
import type { Base } from '../corpus/construire.js';
import { ASIE } from '../mvp/partenaires/coursHotes.js';
import { type Acces, type CoursOffre, coursOffert } from './lecteur.js';

/** Un cours du corpus ; `cle` y est unique, le code peut servir à plusieurs sujets. */
export type CoursDuCorpus = CoursOffre & { cle: string; code: string; faculte: string | null; source: string; /** L'université dit elle-même s'il est ouvert aux étudiants en échange ; `null` si elle ne le dit pas. */ ouvertEchange: boolean | null };

interface Rang {
  cle: string;
  code: string;
  titre_original: string | null;
  titre_en: string | null;
  faculte: string | null;
  departement: string | null;
  departement_original: string | null;
  niveau: 'premier-cycle' | 'cycles-superieurs' | 'mixte';
  type: string | null;
  credits: number | null;
  heures_cours: number | null;
  heures_labo: number | null;
  source: string;
  consulte_le: string;
  fois: number;
  sessions: string | null;
  anglais: number;
  /** « en,fr » ; vide pour une université qui ne le dit que par session. */
  langues: string | null;
  ouvert_echange: number | null;
}

/** Les cours donnés dans ces sessions ; `null` : tous, même ceux dont l'université ne dit pas quand ils se donnent. Un cours sans programme en anglais prend le nom d'origine, puis sa faculté. En Europe, une fiche sans département reste, et le dit ; sans titre, un cours n'est pas pris. */
export function lireCorpus(db: Base, universite: string, sessions: readonly string[] | null): { cours: CoursDuCorpus[]; consulteLe: string } {
  const rangs = db
    .prepare(
      `SELECT c.*, (SELECT count(*) FROM cours x WHERE x.universite = c.universite AND x.code = c.code) AS fois,
              group_concat(o.session) AS sessions, max(o.sections_en_anglais > 0) AS anglais
         FROM cours c ${sessions ? '' : 'LEFT '}JOIN offres o ON o.cours_id = c.id
        WHERE c.universite = ?${sessions ? ` AND o.session IN (${sessions.map(() => '?').join(', ')})` : ''}
        GROUP BY c.id ORDER BY c.cle`,
    )
    .all(universite, ...(sessions ?? [])) as Rang[];
  const cours = rangs.flatMap((r): CoursDuCorpus[] => {
    const [titre, departement] = [r.titre_en ?? r.titre_original, r.departement ?? r.departement_original ?? r.faculte ?? (ASIE.has(universite.slice(-2)) ? null : 'Non précisé')];
    if (!titre || !departement) return [];
    return [
      {
        cle: r.cle,
        code: r.code,
        faculte: r.faculte,
        source: r.source,
        ouvertEchange: r.ouvert_echange === null ? null : r.ouvert_echange === 1,
        ...coursOffert({
          id: r.fois === 1 ? r.code : r.cle, titre, titreOriginal: r.titre_original ?? titre, departement,
          // Ouvert aux deux cycles : un étudiant de bac peut le prendre.
          niveau: r.niveau === 'cycles-superieurs' ? 'cycles-superieurs' : 'premier-cycle', deuxCycles: r.niveau === 'mixte',
          type: r.type, credits: r.credits, heures: [r.heures_cours ?? 0, r.heures_labo ?? 0], sessions: sessions && r.sessions ? r.sessions.split(',').sort() : [], anglais: r.anglais === 1 || /\ben\b/.test(r.langues ?? ''), ...(/\bfr\b/.test(r.langues ?? '') && { francais: true as const }),
        }),
      },
    ];
  });
  return { cours, consulteLe: rangs.reduce((d, r) => (r.consulte_le > d ? r.consulte_le : d), '') };
}

/** La base de ce poste. */
export function ouvrirCorpus(chemin = process.env['CORPUS_BASE'] ?? 'data/base/corpus.sqlite'): Base {
  if (!existsSync(chemin)) throw new Error(`${chemin} n'existe pas : lance npm run corpus:recuperer, ou npm run corpus:construire`);
  return new Database(chemin, { readonly: true });
}

/** Lit la base de ce poste et note de quand datent ses cours. */
export function coursDuCorpus(acces: Pick<Acces, 'dater'>, universite: string, sessions: readonly string[]): CoursDuCorpus[] {
  const db = ouvrirCorpus();
  try {
    const { cours, consulteLe } = lireCorpus(db, universite, sessions);
    if (consulteLe) acces.dater(consulteLe);
    return cours;
  } finally {
    db.close();
  }
}

/** Le cours, dans le format de l'offre : sans les champs du corpus. */
export const enOffre = ({ cle: _cle, code: _code, faculte: _faculte, source: _source, ouvertEchange: _ouvert, ...cours }: CoursDuCorpus, change: Partial<CoursOffre> = {}): CoursOffre => ({ ...cours, ...change });
