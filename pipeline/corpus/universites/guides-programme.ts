/** Six universités qui publient le guide complet d'un programme en PDF : un module après l'autre, dans un seul document. */
import { lireCatalogue, recoller } from '../../mvp/partenaires/europe/centralesupelec-fr.js';
import { lireGuide as lireKit } from '../../mvp/partenaires/europe/karlsruher-institut-fur-technologie-de.js';
import * as clausthal from '../../mvp/partenaires/europe/technische-universitat-clausthal-de.js';
import * as darmstadt from '../../mvp/partenaires/europe/technische-universitat-darmstadt-de.js';
import * as dresde from '../../mvp/partenaires/europe/technische-universitat-dresden-de.js';
import * as wroclaw from '../../mvp/partenaires/europe/wroclaw-university-of-science-and-technology-pl.js';
import { pagesPdf } from '../../mvp/partenaires/europe/modele.js';
import type { Copie, Copies } from '../copies.js';
import { ficheDeCours, nomsDe, sansDoublon, type Champ } from '../fiche.js';
import type { Cours } from '../modele.js';

interface Lu { code: string; titre: string; credits: number | null; heures: string | null; niveau: Cours['niveau'] | null; description: string | null; plan: string | null }
/** L'ancien lecteur du site écarte les séminaires, les projets et les autres domaines ; le corpus garde tout. */
const RIEN = /^$/;
/** Ces lecteurs mettent les objectifs dans `plan` quand le contenu est déjà la description. */
type Rubriques = 'objectifs' | 'horaire';

interface Guide { langue: 'en' | 'fr'; second: Rubriques; programme: (nom: string) => string; lire: (pages: string[][], nom: string, corps: Buffer) => (Lu | null)[] | Promise<(Lu | null)[]> }
const GUIDES: Record<string, Guide> = {
  'karlsruher-institut-fur-technologie-de': { langue: 'en', second: 'objectifs', programme: () => 'Computer Science (M.Sc.)', lire: (p) => lireKit(p, RIEN) },
  'technische-universitat-darmstadt-de': { langue: 'en', second: 'objectifs', programme: (nom) => (nom.includes('_aiml') ? 'Artificial Intelligence and Machine Learning (M.Sc.)' : 'Computer Science (M.Sc.)'), lire: (p) => darmstadt.decouper(p).map((m) => darmstadt.lireFiche(m, RIEN)) },
  'technische-universitat-dresden-de': { langue: 'en', second: 'objectifs', programme: () => 'Computational Modeling and Simulation (M.Sc.)', lire: (p) => dresde.decouper(p).map((m) => dresde.lireFiche(m, RIEN)) },
  'wroclaw-university-of-science-and-technology-pl': { langue: 'en', second: 'horaire', programme: (nom) => (nom.includes('kpr_ite') ? 'Computer Engineering' : 'Applied Computer Science'), lire: (p) => wroclaw.decouper(p).map(wroclaw.lireFiche) },
  'technische-universitat-clausthal-de': {
    langue: 'en', second: 'objectifs', programme: (nom) => (nom.includes('_im_') ? 'Intelligent Manufacturing (M.Sc.)' : 'Informatik (M.Sc.)'),
    lire: async (p, nom, corps) => {
      const [titres, modules] = [await clausthal.lireTitres(corps), clausthal.decouper(p)];
      // Le titre se lit à part, dans l'ordre des modules : un de trop et chacun porterait le titre du voisin.
      if (titres.length !== modules.length) throw new Error(`${nom} : ${titres.length} titres pour ${modules.length} modules`);
      return modules.map((m, i) => clausthal.lireFiche(m, titres[i]!));
    },
  },
  // Les cours se donnent en français ; le catalogue est écrit en anglais.
  'centralesupelec-fr': { langue: 'fr', second: 'objectifs', programme: () => 'Spécialité Informatique (campus de Metz)', lire: (p, nom) => lireCatalogue(p, nom.includes('1a') ? 'premier-cycle' : 'cycles-superieurs') },
};

const documents = (copies: Copies): Copie[] => copies.toutes('document/').filter((c) => c.corps.subarray(0, 4).toString() === '%PDF');
export const lireGuideProgramme = (universite: string) => async (copies: Copies): Promise<Cours[]> => {
  const { langue, second, programme, lire } = GUIDES[universite]!;
  const cours: Cours[] = [];
  for (const c of documents(copies)) {
    for (const x of await lire(await pagesPdf(c as never), c.url.toLowerCase(), c.corps)) {
      if (!x) continue;
      cours.push(ficheDeCours(
        { universite, code: x.code, titreEn: x.titre, departement: programme(c.url.toLowerCase()), credits: x.credits, niveau: x.niveau ?? 'cycles-superieurs', langues: [langue] },
        new Map([['description', x.description], [second, x.plan], ['notes', x.heures && `Volume horaire : ${x.heures}`]].filter((t): t is [Champ, string] => !!t[1])), c,
      ));
    }
  }
  return sansDoublon(cours);
};

/** La personne responsable est sur la ligne de l'étiquette, ou sur la suivante. */
const RESPONSABLE = /^(?:(?:Specialization |Module )?[Cc]oordinators?:?|Course supervisor:|Language Module owner|SUBJECT SUPERVISOR .*)\s*(.*)$/;
export async function professeursGuideProgramme(copies: Copies): Promise<string[]> {
  const noms: string[] = [];
  for (const c of documents(copies)) {
    const lignes = (await pagesPdf(c as never)).flat().map((l) => l.trim());
    for (const [i, l] of lignes.entries()) {
      const m = RESPONSABLE.exec(l);
      if (!m) continue;
      const dit = recoller(m[1] || lignes[i + 1] || '').replace(/^(?:German\/English|German|English)\s+/, '').replace(/\S+@\S+/g, '').replace(/(?:(?:Junior-?)?Prof\.|Dr\.(?:-Ing\.)?|TT-|PD|rer\. nat\.|habil\.|phil\.)\s*/g, '');
      if (!/Komisja|Dean|Faculty|University|professor/i.test(dit)) noms.push(...nomsDe(dit));
    }
  }
  return noms;
}
