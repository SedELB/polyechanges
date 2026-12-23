/** Tire de la base SQL ce que lit la page « Équivalences » : tous les cours de Poly, et les équivalents de chacun. */
import type { CouvertureUniversite, CoursPolyResume, Equivalent, FichierEquivalences } from '../../shared/mvp/index.js';
import { codeAffiche } from '../mvp/partenaires/coursHotes.js';
import type { Base } from './construire.js';

/** Pistes montrées quand un cours n'a aucun équivalent. */
const NOMBRE_DE_PISTES = 5;

interface LigneResume extends Omit<CoursPolyResume, 'pays'> {
  pays: string | null;
}
interface LigneEquivalent extends Omit<Equivalent, 'langues' | 'horsListe'> {
  langues: string | null;
  horsListe: number;
}

export function resumeEquivalences(db: Base): CoursPolyResume[] {
  const lignes = db
    .prepare(
      `SELECT c.sigle, c.titre, c.credits, c.origine, c.non_compare AS raison, c.equivalents, c.elevees, c.universites,
              (SELECT group_concat(DISTINCT e.pays) FROM equivalents e WHERE e.sigle = c.sigle) AS pays,
              (SELECT count(*) FROM liens l JOIN cours h ON h.id = l.cours
               WHERE l.sigle = c.sigle AND l.avis IN ('elevee', 'moyenne') AND h.langues LIKE '%fr%') AS enFrancais
       FROM couverture c ORDER BY c.sigle`,
    )
    .all() as LigneResume[];
  return lignes.map((l) => ({ ...l, pays: l.pays?.split(',').sort() ?? [] }));
}

const COLONNES = `u.id AS universite, c.code, c.titre, c.credits, c.heures, c.niveau, c.langues, c.lien, l.avis, l.raison,
  round(l.pourcentage) AS pourcentage, l.hors_liste AS horsListe`;
const JOINTURE = 'FROM liens l JOIN cours c ON c.id = l.cours JOIN universites u ON u.id = c.universite WHERE l.sigle = ?';

const versEquivalent = ({ langues, horsListe, ...l }: LigneEquivalent): Equivalent => ({
  ...l,
  code: codeAffiche(l.code),
  ...(langues && { langues: langues.split(',') as ('en' | 'fr')[] }),
  ...(horsListe === 1 && { horsListe: true as const }),
});

/** Un fichier par cours de Poly comparé. Sans équivalent, les cours les plus proches jugés faibles servent de pistes. */
export function fichiersEquivalences(db: Base): FichierEquivalences[] {
  const equivalents = db.prepare(
    `SELECT ${COLONNES} ${JOINTURE} AND l.avis IN ('elevee', 'moyenne')
     ORDER BY l.avis = 'moyenne', l.hors_liste, l.pourcentage DESC, u.nom, c.code`,
  );
  const pistes = db.prepare(`SELECT ${COLONNES} ${JOINTURE} AND l.avis = 'faible' ORDER BY l.pourcentage DESC, u.nom, c.code LIMIT ${NOMBRE_DE_PISTES}`);
  const cours = db.prepare('SELECT sigle FROM cours_poly WHERE non_compare IS NULL ORDER BY sigle').all() as { sigle: string }[];
  return cours.map(({ sigle }) => {
    const trouves = (equivalents.all(sigle) as LigneEquivalent[]).map(versEquivalent);
    return { sigle, equivalents: trouves, pistes: trouves.length > 0 ? [] : (pistes.all(sigle) as LigneEquivalent[]).map(versEquivalent) };
  });
}

/** Par université partenaire : cours comparés et cours de Poly qui y ont un équivalent, ou pourquoi rien n'est comparé. */
export function couvertureUniversites(db: Base, raisons: Record<string, string>): Record<string, CouvertureUniversite> {
  const lignes = db
    .prepare(
      `SELECT u.id, (SELECT count(*) FROM cours c WHERE c.universite = u.id AND c.non_compare IS NULL) AS cours,
              (SELECT group_concat(DISTINCT e.sigle) FROM equivalents e WHERE e.id_universite = u.id) AS sigles
       FROM universites u ORDER BY u.id`,
    )
    .all() as { id: string; cours: number; sigles: string | null }[];
  return Object.fromEntries(
    lignes
      .filter((l) => l.cours > 0 || raisons[l.id])
      .map(({ id, cours, sigles }) => [id, { cours, sigles: sigles?.split(',').sort() ?? [], ...(cours === 0 && { raison: raisons[id] }) }]),
  );
}
