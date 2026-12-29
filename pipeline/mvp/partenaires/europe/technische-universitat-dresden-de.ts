/** TU Dresden : les descriptions de modules en anglais du master Computational Modeling and Simulation (PDF). */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const GUIDE = 'https://tu-dresden.de/ing/informatik/ressourcen/dateien/cms/ordnungen-1/ModuleDescriptions_EN.pdf';
/** Projets, séminaires de lecture, langues et matières hors du domaine. */
const HORS =
  /literature stud|project|research|foreign language|environment|climate|geodata|geodetic|remote sensing|hydro|laser scanning|laser systems|biological|biology|fluid|aerodynamics|energy|resource|active matter|multifield|finite element|multi-body|electromechanical|sound|surgery|atmosphere/i;

export function decouper(pages: string[][]): string[] {
  /** Chaque page commence par son numéro. */
  return pages
    .map((p) => (/^\d+$/.test(p[0] ?? '') ? p.slice(1) : p).join('\n'))
    .join('\n')
    .split(/^Module name /m)
    .slice(1);
}

/** Texte d'une rubrique ; les mots coupés en fin de ligne sont recollés. */
function rubrique(module: string, debut: RegExp, fin: RegExp): string | null {
  const d = debut.exec(module);
  if (!d) return null;
  const reste = module.slice(d.index + d[0].length);
  const f = fin.exec(reste);
  return normalizeText((f ? reste.slice(0, f.index) : reste).replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')) || null;
}

export function lireFiche(module: string, hors = HORS): CoursLuAsie | null {
  const titre = rubrique(module, /^/, /\nModule number/);
  const code = /\nModule number\s+(CMS-[A-Za-z0-9-]*[A-Za-z0-9])/.exec(module)?.[1];
  /** Les intitulés varient d'une fiche à l'autre (« Contents », « Course Content », « Teaching and Learning Formats »). */
  const METHODES = /\nTeaching(?: and [Ll]earning)?\s+(?:[Mm]ethods|[Ff]ormats?)/;
  const CONTENU = /\n(?:Course )?[Cc]ontents?\b(?: and [Qq]ualification [Oo]bjectives)?/;
  const methodes = rubrique(module, METHODES, /\nPrerequisites/) ?? '';
  /** Seulement l'anglais certain : « may be German or English » est écarté. */
  if (!titre || !code || hors.test(titre) || !/language of instruction[^.]*? is English/i.test(methodes)) return null;
  const credits = /(\d+) credit points/i.exec(rubrique(module, /\nCredit[^\n]*[Gg]rades?/, /\nModule frequency/) ?? '')?.[1];
  const formes = /(?:comprises|consists of|includes) (.*?),? and (?:the )?self-study/i.exec(methodes)?.[1];
  const contenu = rubrique(module, CONTENU, METHODES);
  const objectifs = rubrique(module, /\nLearning (?:goals|objectives|outcomes)/i, CONTENU);
  return {
    code,
    titre,
    credits: credits ? Number(credits) : null,
    heures: formes && /SWS/.test(formes) ? formes.replace(/\s*(totaling|for a total of)\s*/gi, ' ') : null,
    niveau: 'cycles-superieurs',
    description: contenu ?? objectifs,
    plan: contenu ? objectifs : null,
  };
}

const lecteur: LecteurEurope = {
  universite: 'technische-universitat-dresden-de',
  preuveLangue: { texte: '« The language of instruction … is English », dans la fiche de chaque module.', url: GUIDE },
  portee:
    'Modules du master Computational Modeling and Simulation donnés en anglais, sans projets ni études de littérature. Les modules « German or English » ' +
    'et ceux des autres masters (Computer Science : langue fixée en début de semestre) manquent.',
  async collecter(lire) {
    const page = await lire(GUIDE);
    const cours: CoursEurope[] = [];
    for (const module of decouper(await pagesPdf(page))) {
      const fiche = lireFiche(module);
      if (fiche) cours.push({ ...fiche, langues: ['en'], langueDescription: 'en', url: GUIDE, page });
    }
    return cours;
  },
};

export default lecteur;
