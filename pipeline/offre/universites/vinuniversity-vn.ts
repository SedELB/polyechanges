/** VinUniversity : les deux classeurs « VinUni Course list », publiés pour les étudiants en échange. */
import { readXlsx } from '../../readers/xlsx.js';
import { type CoursOffre, coursOffert, type LecteurOffre, net, nombre } from '../lecteur.js';

const FICHIERS = 'https://vinuni.edu.vn/wp-content/uploads/2025/04/';
const FICHE = `${FICHIERS}Inbound-Semester-Exchange-Factsheet-Final-1.pdf`;
const CLASSEURS: Record<string, string> = { '2026-1': 'VinUni_Spring-2026_Course-list.xlsx', '2026-3': 'VinUni-Fall-Course-List.xlsx' };
/** Une feuille par collège ; seul le MBA est aux cycles supérieurs. Les deux classeurs n'écrivent pas les collèges de la même façon. */
const FEUILLES: Record<string, Pick<CoursOffre, 'departement' | 'niveau'>> = {
  CBM: { departement: 'College of Business and Management', niveau: 'premier-cycle' },
  CAS: { departement: 'College of Arts and Science', niveau: 'premier-cycle' },
  CECS: { departement: 'College of Engineering and Computer Science', niveau: 'premier-cycle' },
  CHS: { departement: 'College of Health Sciences', niveau: 'premier-cycle' },
  CBM_MBA: { departement: 'College of Business and Management', niveau: 'cycles-superieurs' },
};
/** Une partie du même cours, ou un groupe donné en vietnamien : ce n'est pas le titre. */
const PARTIE = /\s*\(\s*(theory|practice|lab practicals|workshop|core|vincore)\s*\)$/i;
const EN_VIETNAMIEN = /\s*-\s*deliver(ed)? in vietnamese$/i;

/** Une feuille : un tableau dont les colonnes sont trouvées par leur titre. */
export function lireFeuille(nom: string, rangees: readonly (readonly (string | undefined)[])[], session: string): CoursOffre[] {
  const feuille = FEUILLES[nom];
  if (!feuille) throw new Error(`VinUniversity : feuille inconnue (${nom})`);
  const cases = rangees.map((r) => Array.from(r ?? [], (c) => net(c ?? '')));
  const entete = cases.findIndex((r) => r.some((c) => /^course code/i.test(c)));
  const [code, titre, credits] = [/^course code/i, /^course title/i, /^credit/i].map((r) => cases[entete]?.findIndex((c) => r.test(c)) ?? -1) as [number, number, number];
  if (code < 0 || titre < 0 || credits < 0) throw new Error(`VinUniversity : tableau introuvable (${nom})`);
  return cases.slice(entete + 1).flatMap((r) => {
    // Une rangée sans code ni titre ne dit rien d'un cours.
    if (!r[code] || !r[titre]) return [];
    const publie = r[titre].replace(EN_VIETNAMIEN, '');
    return [coursOffert({ ...feuille, id: r[code], titre: publie.replace(PARTIE, ''), credits: nombre(r[credits]), sessions: [session], anglais: publie === r[titre] })];
  });
}

const lecteur: LecteurOffre = {
  universite: 'vinuniversity-vn',
  page: FICHE,
  sessions: Object.keys(CLASSEURS),
  regle: { texte: 'Exchange students can select courses as long as there are slots available and they meet the prerequisite requirements.', url: FICHE },
  langue: { texte: 'VinUni is an English-speaking campus', url: FICHE },
  portee: 'Les deux listes que VinUniversity publie pour les étudiants en échange, tous collèges : le printemps 2026 et l’automne. Leur page d’accueil écrit aussi « 100% Programs taught in English » (`data/preuves/langue-asie.md`).',
  manque: 'Quelques cours de politique se donnent aussi, ou seulement, en vietnamien : la liste le dit. Les listes ne donnent pas les heures par semaine. La règle ne dit pas si le MBA est ouvert au bac : ses cours ne sont pas proposés.',
  collecter: async (acces) => {
    const lus: CoursOffre[] = [];
    for (const [session, fichier] of Object.entries(CLASSEURS)) {
      for (const { name, rows } of readXlsx((await acces.lire(FICHIERS + fichier)).corps)) lus.push(...lireFeuille(name.trim(), rows, session));
    }
    return lus;
  },
  ouvert: (c) => c.niveau === 'premier-cycle' && c.credits !== 0 && !/\b(internship|thesis|capstone|practicum|clerkship)\b/i.test(c.titre),
};
export default lecteur;
