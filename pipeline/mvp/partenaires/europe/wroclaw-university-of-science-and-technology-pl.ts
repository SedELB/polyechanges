/** Politechnika Wrocławska : les « karty przedmiotów » (un PDF par programme en anglais de la faculté W04N). */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope } from './modele.js';
import type { CoursLuAsie } from '../lecteursAsie.js';

const BASE = 'https://wit.pwr.edu.pl';
/** Programme d'études 2024-2025, le plus récent publié : informatique appliquée (1er et 2e cycle) et génie informatique (2e cycle). */
const GUIDES = [
  `${BASE}/d/sGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFpOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5VVVdbOA/kpr_ist_si_en_24.pdf`,
  `${BASE}/d/PGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFVOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5aXVVfOA/kpr_ist_eng_sm_24.pdf`,
  `${BASE}/d/FGBUKOTtQKxVvAU1oREFBPF0WUXJ-WFVOSylDC0QSFG9PFQk5Eht1FRMSWHoFPFgHFkhCfn5aXVVROA/kpr_ite_eng_sm_24.pdf`,
];
const HORS = /thesis|diploma|seminar|practice|placement|internship|practical training|social communication|presentation techniques|team project|research project|sport|physical education|language|polish|physics|philosophy|intellectual property/i;

/** Texte entre un intertitre et le premier des suivants. */
function entre(t: string, debut: RegExp, fin: RegExp): string {
  const d = debut.exec(t);
  if (!d) return '';
  const reste = t.slice(d.index + d[0].length);
  const f = fin.exec(reste);
  return f ? reste.slice(0, f.index) : reste;
}

export function lireFiche(carte: string): CoursLuAsie | null {
  const titre = normalizeText(entre(carte, /Name (?:of subject )?in English:?/i, /\n(?:Main field|Specialization|Profile|Level and)/i));
  const code = /Subject code:?\s*([A-Z0-9][A-Za-z0-9-]{5,})/i.exec(carte)?.[1];
  if (!titre || !code) return null;
  const niveau = /Level and form of studies:?\s*(1st|I\b|first)/i.test(carte)
    ? 'premier-cycle'
    : /Level and form of studies:?\s*(2nd|II\b|second)/i.test(carte)
      ? 'cycles-superieurs'
      : null;
  /** Une valeur par forme de cours : leur somme donne les crédits du cours. */
  const points = /\nNumber of ECTS points((?:[ \t]+\d+(?:[.,]\d)?)+)/i.exec(carte)?.[1];
  const credits = points?.trim().split(/\s+/).reduce((s, n) => s + Number(n.replace(',', '.')), 0) || null;
  const objectifs = normalizeText(entre(carte, /SUBJECT OBJECTIVES/i, /SUBJECT (EDUCATIONAL|LEARNING)|PROGRAMME CONTENT|PROGRAM CONTENT/i));
  const contenu = entre(carte, /PROGRAMM?E? CONTENT/i, /TEACHING TOOLS|EVALUATION OF|PRIMARY AND SECONDARY/i);
  const heures: string[] = [];
  const sujets: string[] = [];
  for (const bloc of contenu.split(/(?=\b(?:lectures?|class(?:es)?|laboratory|project|seminar)\s+Number of)/i)) {
    const forme = /^(lecture|class(?:es)?|laboratory|project|seminar)s?\s+Number of/i.exec(bloc)?.[1];
    const total = /Total(?: number of)? hours:?\s*(\d+)/i.exec(bloc)?.[1];
    if (forme && total) heures.push(`${forme.toLowerCase()} ${total} h`);
    /** Chaque séance commence par son numéro (« Lec3 », « Lab 4 »…) et finit par ses heures. */
    for (const s of bloc.split(/\n(?=(?:Lec|Lab|La|Cl|Pr|Proj|Sem)\.? ?\d+)/).slice(1)) {
      const sujet = normalizeText(s.split(/\n?Total/i)[0]!)
        .replace(/^(Lec|Lab|La|Cl|Pr|Proj|Sem)\.? ?\d+(\s*[-–,]\s*(Lec|Lab|La|Cl|Pr|Proj|Sem)?\.? ?\d+)?\s*/, '')
        .replace(/\s+\d+$/, '');
      if (sujet && !/health and safety|test\b|colloquium|exam|credit|assessment|passing|grading/i.test(sujet)) sujets.push(sujet);
    }
  }
  const plan = [...new Set(sujets)].join(' ; ') || null;
  return {
    code,
    titre,
    credits,
    heures: heures.length > 0 ? `${heures.join(', ')} au total` : null,
    niveau,
    description: objectifs.replace(/\bC\d\b\.?\s*/g, '') || plan,
    plan: objectifs ? plan : null,
  };
}

export function decouper(pages: string[][]): string[] {
  return pages.map((p) => p.join('\n')).join('\n').split(/SUBJECT CARD/).slice(1);
}

const lecteur: LecteurEurope = {
  universite: 'wroclaw-university-of-science-and-technology-pl',
  preuveLangue: {
    texte: 'Fiches des programmes « Applied Computer Science in English » et « Computer Engineering in English ».',
    url: `${BASE}/en/candidates/1st-cycle-studies/applied-computer-science-in-english`,
  },
  portee:
    'Fiches de cours des programmes en anglais de la faculté d’informatique et des télécommunications, programme d’études 2024-2025 (le plus récent publié), ' +
    'sans les mémoires, séminaires et stages.',
  async collecter(lire) {
    const cours: CoursEurope[] = [];
    for (const url of GUIDES) {
      const page = await lire(url);
      for (const carte of decouper(await pagesPdf(page))) {
        const fiche = lireFiche(carte);
        if (fiche && !HORS.test(fiche.titre)) cours.push({ ...fiche, langues: ['en'], langueDescription: 'en', url, page });
      }
    }
    return cours;
  },
};

export default lecteur;
