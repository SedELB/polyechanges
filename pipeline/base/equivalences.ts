/** Tire de la base SQL ce que lit la page « Équivalences » : tous les cours de Poly, et les équivalents de chacun. */
import type { Apercu, CouvertureUniversite, CoursPolyResume, Equivalent, FichierEquivalences, MotsDuCours, Universite } from '../../shared/mvp/index.js';
import { codeAffiche } from '../mvp/partenaires/coursHotes.js';
import type { Base } from './construire.js';

interface LigneEquivalent extends Omit<Equivalent, 'langues' | 'horsListe' | 'titreSeul' | 'trouvees' | 'moinsSur'> {
  langues: string | null;
  horsListe: number;
  titreSeul: number;
  ordre: number | null;
  /** Rangs des notions trouvées, en JSON. */
  trouvees: string;
  moinsSur: number;
}

export function resumeEquivalences(db: Base): CoursPolyResume[] {
  const lignes = db
    .prepare('SELECT sigle, titre, credits, origine, non_compare AS raison, equivalents, elevees, universites FROM couverture ORDER BY sigle')
    .all() as Omit<CoursPolyResume, 'pays'>[];
  const parPays = db.prepare(
    `SELECT pays, count(*) AS tous, count(CASE WHEN langues LIKE '%fr%' THEN 1 END) AS enFrancais
     FROM equivalents WHERE sigle = ? GROUP BY pays ORDER BY pays`,
  );
  return lignes.map((l) => ({
    ...l,
    pays: Object.fromEntries((parPays.all(l.sigle) as { pays: string; tous: number; enFrancais: number }[]).map((p) => [p.pays, [p.tous, p.enFrancais]])),
  }));
}

const COLONNES = `u.id AS universite, c.code, c.titre, c.credits, c.heures, c.niveau, c.langues, c.lien, l.avis, l.raison,
  round(l.pourcentage) AS pourcentage, l.hors_liste AS horsListe, l.titre_seul AS titreSeul, coalesce(l.ordre, l.compatibilite) AS ordre, l.moins_sur AS moinsSur,
  (SELECT json_group_array(n.rang ORDER BY n.rang) FROM liens_notions t JOIN notions n ON n.sigle = t.sigle AND n.id = t.notion
   WHERE t.sigle = l.sigle AND t.cours = l.cours AND t.trouvee = 1) AS trouvees`;
const JOINTURE = 'FROM liens l JOIN cours c ON c.id = l.cours JOIN universites u ON u.id = c.universite WHERE l.sigle = ?';

const versPiste = ({ langues, horsListe, titreSeul, ordre: _, trouvees: _trouvees, moinsSur: _moinsSur, ...l }: LigneEquivalent): Equivalent => ({
  ...l,
  code: codeAffiche(l.code),
  ...(langues && { langues: langues.split(',') as ('en' | 'fr')[] }),
  ...(horsListe === 1 && { horsListe: true as const }),
  ...(titreSeul === 1 && { titreSeul: true as const }),
});

const versEquivalent = (l: LigneEquivalent): Equivalent => ({
  ...versPiste(l),
  ...(l.titreSeul === 0 && { trouvees: JSON.parse(l.trouvees) as number[] }),
  ...(l.moinsSur === 1 && { moinsSur: true as const }),
});

/**
 * Le moteur ne range que les cours d'une même université et d'un même groupe : c'est là qu'il fait mieux que le %. Les
 * universités gardent leurs places : leurs cours les échangent entre eux.
 */
export function rangerDansChaqueUniversite<T extends Pick<LigneEquivalent, 'universite' | 'ordre'>>(lignes: readonly T[], groupe: (l: T) => string): T[] {
  const cle = (l: T): string => `${l.universite}/${groupe(l)}`;
  const files = new Map<string, T[]>();
  for (const l of [...lignes].sort((a, b) => (b.ordre ?? 0) - (a.ordre ?? 0))) files.set(cle(l), [...(files.get(cle(l)) ?? []), l]);
  return lignes.map((l) => files.get(cle(l))!.shift()!);
}

/** Un fichier par cours de Poly comparé : ses équivalents, puis le cours le plus proche de chaque université qui n'en a pas. */
export function fichiersEquivalences(db: Base): FichierEquivalences[] {
  const equivalents = db.prepare(
    `SELECT ${COLONNES} ${JOINTURE} AND l.avis IN ('elevee', 'moyenne')
     ORDER BY l.avis = 'moyenne', l.hors_liste, l.pourcentage DESC, u.nom, c.code`,
  );
  // Le meilleur cours faible de l'université ; à défaut, le plus proche de ceux qui ne sont pas équivalents.
  const pistes = db.prepare(
    `SELECT ${COLONNES} ${JOINTURE} AND (l.avis = 'faible' OR l.plus_proche = 1)
       AND NOT EXISTS (SELECT 1 FROM equivalents e WHERE e.sigle = l.sigle AND e.id_universite = u.id)
     ORDER BY l.plus_proche, l.titre_seul, l.pourcentage DESC, u.nom, l.hors_liste, c.code`,
  );
  const notions = db.prepare('SELECT libelle FROM notions WHERE sigle = ? ORDER BY rang').pluck();
  const cours = db.prepare('SELECT sigle FROM cours_poly WHERE non_compare IS NULL ORDER BY sigle').all() as { sigle: string }[];
  return cours.map(({ sigle }) => {
    const bons = rangerDansChaqueUniversite(equivalents.all(sigle) as LigneEquivalent[], (e) => `${e.avis}/${e.horsListe}`);
    const vues = new Set<string>();
    // Un seul cours par université : s'il passait du français à l'anglais, elle disparaîtrait du filtre « en français ».
    const proches = rangerDansChaqueUniversite(pistes.all(sigle) as LigneEquivalent[], (p) => `${p.avis}/${p.titreSeul}/${p.langues?.includes('fr') ?? false}`)
      .filter((p) => !vues.has(p.universite) && vues.add(p.universite));
    return { sigle, notions: notions.all(sigle) as string[], equivalents: bons.map(versEquivalent), pistes: proches.map(versPiste) };
  });
}

/** Ce que la page « Équivalences » cherche en plus du sigle et du titre. L'identifiant d'une notion est son nom anglais. */
export function motsDeRecherche(db: Base, fichiers: readonly FichierEquivalences[], titres: Record<string, { en: string }>): Record<string, MotsDuCours> {
  const ids = db.prepare('SELECT id FROM notions WHERE sigle = ? ORDER BY rang').pluck();
  return Object.fromEntries(
    fichiers.map(({ sigle, notions, equivalents }) => {
      const anglais = ids.all(sigle) as string[];
      return [
        sigle,
        {
          titre: titres[sigle]?.en ?? '',
          notions: notions.map((libelle, i): MotsDuCours['notions'][number] => [libelle, anglais[i].replaceAll('-', ' ')]),
          accueil: equivalents.map((e): MotsDuCours['accueil'][number] => [e.universite, e.code, e.titre, e.langues?.includes('fr') ? 1 : 0]),
        },
      ];
    }),
  );
}

/** Par université partenaire : cours comparés et cours de Poly qui y ont un équivalent, ou pourquoi rien n'est comparé. */
export function couvertureUniversites(db: Base, raisons: Record<string, string>): Record<string, CouvertureUniversite> {
  const lignes = db
    .prepare(
      `SELECT u.id, (SELECT count(*) FROM cours c WHERE c.universite = u.id
                AND (c.non_compare IS NULL OR EXISTS (SELECT 1 FROM liens l WHERE l.cours = c.id))) AS cours,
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

/** Les nombres de l'accueil. */
export function apercu(universites: readonly Universite[], couverture: Record<string, CouvertureUniversite>): Apercu {
  return {
    universites: universites.length,
    pays: new Set(universites.map((u) => u.pays)).size,
    comparees: Object.values(couverture).filter((c) => c.cours > 0).length,
  };
}
