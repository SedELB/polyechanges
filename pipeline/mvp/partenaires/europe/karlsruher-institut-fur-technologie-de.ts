/**
 * KIT : « Module Handbook » anglais (PDF) du Master Informatics, règlement 2025, semestre d'hiver 2026-2027. Chaque
 * module publie sa langue, ses crédits, ses objectifs et son contenu. Les coordonnateurs ne sont pas lus.
 */
import { normalizeText, pagesPdf, type CoursEurope, type LecteurEurope, type Page } from './modele.js';

const GUIDE = 'https://www.informatik.kit.edu/downloads/stud/88-979-H-2025_v1_2026-09-09_en.pdf';

/** Entêtes et pieds de page répétés, et puces seules. */
const BRUIT = /^(\d+ MODULES? Module:.*|Computer Science Master 2025 \(.*|Module Handbook as of .*|[◦•▪–-])$/;
const DEBUT = /^M \d+\.\d+ Module: /;
/** Rubriques d'un module, dans le texte. */
const RUBRIQUES = /^(Assessment|Prerequisites|Competence Goal|Content|Module [Gg]rade [Cc]alculation|Annotations?|Workload|Recommendations?|Learning type|Literature|References|Teaching and Learning Methods|Base for)$/;
const EXCLUS = /seminar|practical(?! SAT| introduction)|\blab\b|laboratory|internship|thesis|project|praktikum|key competenc|interdisciplinary|\blaw\b|marketing|lecture series|business|service design/i;

export interface FicheKit extends Omit<CoursEurope, 'page' | 'url'> {
  feuille: number;
}

/** Enlève les phrases qui nomment une personne et les adresses. */
const sansPersonnes = (t: string): string =>
  normalizeText(
    t
      .replace(/\S+@\S+\.\w+/g, '')
      .split(/(?<!\b(?:Prof|Dr)\.)(?<=[.!?])\s+(?=[A-Z])/)
      .filter((p) => !/\b(Prof|Dr)\./.test(p))
      .join(' '),
  );

export function lireGuide(pages: readonly string[][], exclus = EXCLUS): FicheKit[] {
  const lignes = pages.flatMap((p, i) => p.map((l) => ({ l, feuille: i + 1 }))).filter(({ l }) => !BRUIT.test(l));
  const debuts = lignes.flatMap(({ l }, i) => (DEBUT.test(l) ? [i] : []));
  return debuts.flatMap((d, k) => {
    const bloc = lignes.slice(d, debuts[k + 1] ?? lignes.length).map(({ l }) => l);
    // Le titre et son code entre crochets peuvent tenir sur plusieurs lignes.
    const fin = bloc.findIndex((l) => /^Coordinators?:/.test(l));
    const entete = /^(.*?)\s*\[(M-[A-Z]+-\s?\d+)\]/.exec(bloc.slice(0, fin < 0 ? 3 : fin).join(' ').replace(DEBUT, ''));
    if (!entete) return [];
    const titre = normalizeText(entete[1]!);
    const valeur = (nom: string): string => bloc[bloc.indexOf(nom) + 1] ?? '';
    const langue = bloc.includes('Language') ? valeur('Language') : '';
    const langues = [...(/English/.test(langue) ? ['en' as const] : []), ...(/French/.test(langue) ? ['fr' as const] : [])];
    if (langues.length === 0 || exclus.test(titre)) return [];
    const sections = new Map<string, string[]>();
    let courante: string[] | null = null;
    for (const l of bloc) {
      const r = RUBRIQUES.exec(l);
      if (r) sections.set(r[1]!, (courante = []));
      else courante?.push(l.replace(/^[•◦▪]\s*/, ''));
    }
    const section = (nom: string): string | null => {
      const t = sansPersonnes((sections.get(nom) ?? []).join(' '));
      return t.length >= 20 ? t : null;
    };
    const contenu = section('Content');
    const objectifs = section('Competence Goal');
    const sws = (sections.get('Workload') ?? []).find((l) => /\bSWS\b/.test(l) && l.length <= 60 && !/[x×=]|\d ?h\b|semester/.test(l));
    return [
      {
        code: entete[2]!.replace(/\s/g, ''),
        titre,
        credits: Number(/^([\d.]+) CP/.exec(valeur('Credits'))?.[1]) || null,
        heures: sws ? normalizeText(sws) : null,
        niveau: 'cycles-superieurs' as const,
        description: contenu ?? objectifs,
        plan: contenu ? objectifs : null,
        langues,
        langueDescription: 'en' as const,
        feuille: lignes[d]!.feuille,
      },
    ];
  });
}

const lecteur: LecteurEurope = {
  universite: 'karlsruher-institut-fur-technologie-de',
  preuveLangue: { texte: 'Chaque module du « Module Handbook Computer Science Master 2025 » publie « Language : English ».', url: GUIDE },
  portee:
    'Modules en anglais du guide du Master Informatics (SPO 2025, hiver 2026-2027), sans les séminaires, laboratoires et projets ; le bachelor n’a pas été lu.',
  async collecter(lire) {
    const page: Page = await lire(GUIDE);
    return lireGuide(await pagesPdf(page)).map(({ feuille, ...c }) => ({ ...c, url: `${GUIDE}#page=${feuille}`, page }));
  },
};

export default lecteur;
