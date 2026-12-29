/** Contrôles du corpus : rien de personnel, rien de vide, des liens entiers et des comptes qui suivent les listes officielles. */
import type { Base } from './construire.js';
import { type NomsConnus, nomsPublies, trouverNoms } from './noms.js';

export interface Ecart {
  controle: string;
  nombre: number;
  exemples: string[];
}

const PERSONNEL: [string, RegExp][] = [
  ['courriel', /[\w.+-]+@[\w-]+\.\w+/],
  ['téléphone', /(?<![\d-])(?:\+82|0\d{1,2})[\s).-]+\d{3,4}[\s.-]+\d{4}(?!\d)/],
  ['lien', /https?:\/\/|www\.\w/i],
  ['réunion', /zoom\.us|meeting id|passcode|회의에 귀하를 초대|inviting you to a scheduled|\+\d{9,},,/i],
  ['ligne de contact', /^\s*(?:office hours?|e-?mail|tel|phone|담당\s*교수|연구실|이메일|전화|조교)\s*[:：]\s*\S/im],
  ['titre et nom', /\bProf(?:essor|\.)\s+[A-Z][a-z]+ [A-Z][a-z]+/],
];

function regle(controle: string, trouves: readonly string[]): Ecart {
  return { controle, nombre: trouves.length, exemples: trouves.slice(0, 8) };
}

/** Les textes qui viennent des professeurs. Les manuels gardent leurs auteurs. */
const TEXTES = `
  SELECT c.universite AS universite, c.universite || ' ' || c.cle AS nom, t.nature AS nature, t.texte AS texte FROM textes t JOIN cours c ON c.id = t.cours_id
  UNION ALL SELECT c.universite, c.universite || ' ' || c.cle, 'semaine ' || s.numero, s.texte FROM semaines s JOIN cours c ON c.id = s.cours_id
  UNION ALL SELECT c.universite, c.universite || ' ' || c.cle, 'évaluation', e.element FROM evaluations e JOIN cours c ON c.id = e.cours_id`;
type Rang = { universite: string; nom: string; nature: string; texte: string };

const autour = (t: string, i: number): string => t.slice(Math.max(0, i - 30), i + 50).replace(/\s+/g, ' ');

export function verifierPersonnel(db: Base): Ecart[] {
  const rangs = db.prepare(TEXTES).all() as Rang[];
  return PERSONNEL.map(([nom, motif]) =>
    regle(`personnel : ${nom}`, rangs.flatMap((r) => {
      const m = motif.exec(r.texte);
      return m ? [`${r.nom} (${r.nature}) : …${autour(r.texte, m.index)}…`] : [];
    })),
  );
}

/** Un nom de professeur (de n'importe quel cours de l'université) resté dans un texte, hors références de livres. */
export async function verifierNoms(db: Base, noms: (universite: string) => NomsConnus | Promise<NomsConnus> = nomsPublies): Promise<Ecart[]> {
  const rangs = (db.prepare(TEXTES).all() as Rang[]).filter((r) => r.nature !== 'manuels');
  const connus = new Map<string, NomsConnus>();
  for (const u of db.prepare('SELECT id FROM universites').pluck().all() as string[]) connus.set(u, await noms(u));
  const restes = rangs.flatMap((r) => trouverNoms(r.texte, connus.get(r.universite)!).slice(0, 1).map(({ place }) => `${r.nom} (${r.nature}) : …${autour(r.texte, place)}…`));
  return [regle('noms de professeurs', [...new Set(restes)])];
}

const REQUETES: [string, string][] = [
  ['cours sans aucun titre', 'SELECT universite || " " || cle AS x FROM cours WHERE titre_original IS NULL AND titre_en IS NULL'],
  ['valeur vide écrite en toutes lettres', "SELECT universite || ' ' || cle AS x FROM cours WHERE lower(titre_original) IN ('null', 'nan', 'undefined', '-') OR lower(titre_en) IN ('null', 'nan', 'undefined', '-') OR lower(departement) IN ('null', 'nan', 'undefined', '-') OR lower(faculte) IN ('null', 'nan', 'undefined', '-')"],
  // Une thèse va jusqu'à 74 crédits à Chulalongkorn.
  ['crédits hors limites', 'SELECT universite || " " || cle || " : " || credits AS x FROM cours WHERE credits < 0 OR credits > 180'],
  ['texte vide ou minuscule', "SELECT c.universite || ' ' || c.cle || ' : ' || t.texte AS x FROM textes t JOIN cours c ON c.id = t.cours_id WHERE t.nature = 'description' AND length(t.texte) < 12"],
  ['balise ou entité restée', "SELECT c.universite || ' ' || c.cle || ' : ' || substr(t.texte, 1, 60) AS x FROM textes t JOIN cours c ON c.id = t.cours_id WHERE t.texte GLOB '*&[a-z]*;*' AND t.texte LIKE '%&_____;%' OR t.texte LIKE '%</%>%'"],
  ['caractère illisible', "SELECT c.universite || ' ' || c.cle AS x FROM textes t JOIN cours c ON c.id = t.cours_id WHERE instr(t.texte, char(65533)) OR instr(t.texte, char(0))"],
  ['numéro de semaine impossible', 'SELECT c.universite || " " || c.cle || " : " || s.numero AS x FROM semaines s JOIN cours c ON c.id = s.cours_id WHERE s.numero NOT BETWEEN 1 AND 20'],
  // Korea publie un nombre par case : quatre professeurs y ont écrit 100 % partout. Ailleurs, un tel total est une erreur de lecture.
  ['évaluation de plus de 130 %', 'SELECT c.universite || " " || c.cle || " " || e.session || " : " || sum(e.poids) AS x FROM evaluations e JOIN cours c ON c.id = e.cours_id WHERE c.universite <> "korea-kr" GROUP BY e.cours_id, e.session, e.source HAVING sum(e.poids) > 130'],
  ['cours sans document', 'SELECT universite || " " || cle AS x FROM cours WHERE id NOT IN (SELECT cours_id FROM documents)'],
  ['donnée sans source', "SELECT 'textes' AS x FROM textes WHERE source NOT LIKE 'http%' OR consulte_le = ''"],
];

export function verifierBase(db: Base): Ecart[] {
  const liens = db.pragma('foreign_key_check') as { table: string }[];
  return [regle('lien cassé entre deux tables', liens.map((l) => l.table)), ...REQUETES.map(([nom, sql]) => regle(nom, db.prepare(sql.replaceAll('"', "'")).pluck().all() as string[]))];
}
