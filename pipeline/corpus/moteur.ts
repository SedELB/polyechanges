/**
 * Du corpus au moteur d'appariement (`pipeline/appariement`) et au site : les cours d'une université, dans le format des
 * collectes du site (`data/mvp/cours-hotes/<universite>.json`), sans ceux que le site a déjà.
 *
 * Un cours passe s'il est décrit en anglais par l'université : le moteur ne lit que l'anglais, et une traduction ne compte pas
 * comme un texte officiel. En Asie, il est ouvert au bac et donné en anglais (choix de l'utilisateur). En Europe, il est donné
 * en anglais ou en français, et la maîtrise reste, comme sur le site. Un cours que l'université ferme aux échanges ne passe pas.
 */
import { heures } from '../mvp/partenaires/ajoutCatalogue.js';
import { ASIE, type CoursCollecte } from '../mvp/partenaires/coursHotes.js';
import type { Base } from './construire.js';

/** En dessous, un texte ne dit pas ce que le cours enseigne. */
export const DESCRIPTION_MINIMUM = 80;
/** Un étudiant de bac n'y prend aucun cours de maîtrise : https://www.lut.fi/en/studies/exchange-studies */
const BAC_SEULEMENT: ReadonlySet<string> = new Set(['lut-university-fi']);

interface Rang {
  id: number;
  cle: string;
  code: string;
  code_ancien: string | null;
  titre_original: string | null;
  titre_en: string | null;
  credits: number | null;
  niveau: string;
  langues: string | null;
  donne_en_anglais: number | null;
  heures_cours: number | null;
  heures_labo: number | null;
  source: string;
  consulte_le: string;
}
interface TexteLu {
  nature: string;
  texte: string;
  source: string;
  consulte_le: string;
}

const nu = (code: string): string => code.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
const ASIATIQUE = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{2}/u;

/** Les cours du corpus que le site n'a pas. `connus` : les codes du site. */
export function coursNouveaux(db: Base, universite: string, connus: Iterable<string> = []): CoursCollecte[] {
  const langue = db.prepare('SELECT langue FROM universites WHERE id = ?').pluck().get(universite) as string | undefined;
  if (!langue) return [];
  const deja = new Set([...connus].map(nu));
  const europe = !ASIE.has(universite.slice(-2));
  // `donne_en_anglais` est vide quand l'université ne dit pas la langue : là où tout s'enseigne en anglais, elle ne le dit pas.
  const rangs = db
    .prepare(
      `SELECT * FROM cours WHERE universite = ? AND (niveau <> 'cycles-superieurs' OR ?) AND ouvert_echange IS NOT 0
       AND (donne_en_anglais = 1 OR (donne_en_anglais IS NULL AND ? = 'en') OR (? AND ',' || langues || ',' LIKE '%,fr,%')) ORDER BY cle`,
    )
    .all(universite, Number(europe && !BAC_SEULEMENT.has(universite)), langue, Number(europe)) as Rang[];
  const textes = db.prepare(
    "SELECT nature, texte, source, consulte_le FROM textes WHERE cours_id = ? AND traduit = 0 AND langue IN ('en', 'mixte') AND nature IN ('description', 'objectifs') ORDER BY langue = 'en' DESC, length(texte) DESC",
  );
  const semaines = db.prepare('SELECT session, numero, texte FROM semaines WHERE cours_id = ? ORDER BY session DESC, numero');
  const fois = new Map<string, number>();
  for (const r of rangs) fois.set(r.code, (fois.get(r.code) ?? 0) + 1);
  return rangs.flatMap((r): CoursCollecte[] => {
    if ([r.cle, r.code, r.code_ancien ?? r.code].some((c) => deja.has(nu(c)))) return [];
    const siens = textes.all(r.id) as TexteLu[];
    const [description, objectifs] = ['description', 'objectifs'].map((n) => siens.find((t) => t.nature === n));
    const principal = description ?? objectifs;
    const texte = [description?.texte, objectifs?.texte].filter(Boolean).join('\n\n');
    const titre = r.titre_en ?? r.titre_original;
    if (!principal || !titre || texte.length < DESCRIPTION_MINIMUM) return [];
    // Le plan le plus complet, s'il est écrit en anglais.
    const plans = new Map<string | null, string[]>();
    for (const s of semaines.all(r.id) as { session: string | null; numero: number; texte: string }[])
      if (!ASIATIQUE.test(s.texte)) plans.set(s.session, [...(plans.get(s.session) ?? []), `${s.numero}. ${s.texte}`]);
    const plan = [...plans.values()].sort((a, b) => b.length - a.length)[0] ?? [];
    return [
      {
        code: fois.get(r.code) === 1 ? r.code : r.cle,
        titre,
        credits: r.credits,
        heures: heures(r.heures_cours === null ? null : { cours: r.heures_cours, laboratoire: r.heures_labo ?? 0 }),
        niveau: r.niveau === 'cycles-superieurs' ? r.niveau : 'premier-cycle',
        source: { url: r.source, consulteLe: r.consulte_le },
        description: { texte, plan: plan.length >= 3 ? plan.join('\n') : null, langue: 'en', source: { url: principal.source, consulteLe: principal.consulte_le, sha256: null } },
        langues: europe ? (['en', 'fr'] as const).filter((l) => (r.langues ?? 'en').split(',').includes(l) || (l === 'en' && r.donne_en_anglais === 1)) : ['en'],
      },
    ];
  });
}
