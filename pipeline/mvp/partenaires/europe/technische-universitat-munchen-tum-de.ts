/**
 * TUM : API publique des modules du guide officiel (api.srv.nat.tum.de). La liste donne la langue de chaque module ;
 * la fiche donne le contenu, les objectifs et les cours offerts par semestre. Les noms des responsables ne sont pas lus.
 */
import { z } from 'zod';
import { html, heuresParSemaine, normalizeText, type CoursEurope, type LangueCours, type LecteurEurope, type Page } from './modele.js';

const API = 'https://api.srv.nat.tum.de/api/v1/mhb/module';
/** Semestres qui montrent que le module se donne encore. */
const SEMESTRES = ['2026w', '2026s', '2025w'];
const MAXIMUM = 190;
/** Fiches lues au plus (limite de 300 pages avec les listes). */
const FICHES_AU_PLUS = 265;

const NON = /seminar|\blab\b|laboratory|praktik|practic|thesis|project|projekt|internship|research|selected|advanced topics|lecture series|ringvorlesung|guided|interdisciplinary|case stud|block ?course|trendweeks|innovation program|topological|bordism|operator algebra|lattice polytope|\bIDP\b/i;
const OUI = /software|program|algorithm|data|learning|intelligen|vision|network|secur|crypt|distributed|operating|database|compiler|code gener|computer (archit|graphics|aided)|architecture|parallel|cloud|robot|signal|digital|processor|embedded|circuit design|optimi|numeric|probabil|statistic|linear algebra|discrete|graph|information (theory|retrieval)|coding|language processing|logic|verification|complexity|visualization|quantum comput|requirements|testing|human.computer/i;
/** Ordre de lecture : informatique d'abord, puis génie électrique, puis mathématiques. */
const PRIORITE = [/^IN[012]/, /^CIT[345]/, /^(EI[017]|IN[89])/, /^CIT/, /^EI/, /^MA/];

/** Ajoutés un à un, après la sélection : physique des jeux, systèmes énergétiques, économie du développement. */
const AJOUTS = ['IN0037', 'EI8029', 'CS0111'];

const liste = z.object({
  next_offset: z.number().nullish(),
  hits: z.array(z.object({ module_code: z.string(), module_title_en: z.string().nullish(), language_tags: z.array(z.string()).nullish() })),
});

const texte = z.string().nullish();
const fiche = z.object({
  module_code: z.string(),
  module_title: z.string(),
  module_title_en: texte,
  module_credits: texte,
  description_version: texte,
  module_levels: z.array(z.object({ short: z.string().nullish() })).nullish(),
  language_tags: z.array(z.string()).nullish(),
  module_content_en: texte,
  module_outcome_en: texte,
  courses: z
    .record(z.string(), z.array(z.object({ activity: z.object({ activity_id: z.string().nullish() }).nullish(), hoursperweek: z.union([z.string(), z.number()]).nullish() })))
    .nullish(),
});

const propre = (t: string | null | undefined): string | null => {
  const n = normalizeText(
    (t ?? '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\S+@\S+\.\w+/g, '')
      // Une phrase qui nomme un enseignant n'est pas reprise.
      .split(/(?<!\b(?:Prof|Dr)\.)(?<=[.!?])\s+(?=[A-Z])/)
      .filter((p) => !/\b(Prof|Dr)\./.test(p))
      .join(' '),
  );
  return n.length >= 20 ? n : null;
};

const compte = (t: string, mots: RegExp): number => t.match(mots)?.length ?? 0;
/** Les champs « _en » reprennent parfois le texte allemand. */
function langueDuTexte(t: string): 'en' | 'autre' {
  return compte(t, /\b(der|die|und|werden|das|für|mit)\b/gi) > compte(t, /\b(the|and|of|to|with|for)\b/gi) ? 'autre' : 'en';
}

/** Heures du semestre le plus récent : VO = cours, UE = travaux dirigés, PR = laboratoire ; sinon le texte court. */
function heuresDe(cours: { activity?: { activity_id?: string | null } | null; hoursperweek?: string | number | null }[]): string | null {
  const parType = new Map<string, number>();
  // Plusieurs groupes d'une même activité : on garde la plus grande charge, sans additionner.
  for (const c of cours) {
    const id = c.activity?.activity_id ?? '';
    parType.set(id, Math.max(parType.get(id) ?? 0, Number(c.hoursperweek) || 0));
  }
  const total = [...parType.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return null;
  if ([...parType.keys()].every((k) => ['VO', 'UE', 'PR'].includes(k))) {
    return heuresParSemaine(parType.get('VO') ?? 0, parType.get('UE') ?? 0, parType.get('PR') ?? 0);
  }
  return `${String(total).replace('.', ',')} h par semaine`;
}

export function lireFiche(page: Page): CoursEurope | null {
  const f = fiche.parse(JSON.parse(html(page)));
  const semestre = SEMESTRES.find((s) => (f.courses?.[s]?.length ?? 0) > 0);
  const langues = (f.language_tags ?? []).filter((l): l is LangueCours => l === 'en' || l === 'fr');
  if (!semestre || langues.length === 0) return null;
  const contenu = propre(f.module_content_en);
  const objectifs = propre(f.module_outcome_en);
  const description = contenu ?? objectifs;
  const niveaux = new Set((f.module_levels ?? []).map((n) => n.short));
  const version = f.description_version ? `&description_version=${f.description_version}` : '';
  return {
    code: f.module_code,
    titre: normalizeText(f.module_title_en || f.module_title),
    credits: Number(f.module_credits) || null,
    heures: heuresDe(f.courses![semestre]!),
    niveau: niveaux.has('M') && !niveaux.has('B') ? 'cycles-superieurs' : niveaux.has('B') && !niveaux.has('M') ? 'premier-cycle' : null,
    description,
    plan: contenu ? objectifs : null,
    langues,
    langueDescription: description ? langueDuTexte(description) : 'en',
    url: `https://api.srv.nat.tum.de/ui/en/mhb/modules/detail/?module_code=${f.module_code}${version}`,
    page,
  };
}

const lecteur: LecteurEurope = {
  universite: 'technische-universitat-munchen-tum-de',
  preuveLangue: {
    texte: 'Chaque module de l’API du guide des modules publie sa langue (module_languages : « English »).',
    url: 'https://api.srv.nat.tum.de/api/v1/mhb/module/IN2064',
  },
  portee:
    'Modules en anglais (IN, CIT, EI, MA) d’informatique, de génie électrique et de mathématiques, offerts en 2025-2026 ou 2026-2027 selon le guide des modules ; sans les séminaires, laboratoires et projets, et pas tous les modules spécialisés ; trois modules hors de ces domaines ou filtres ajoutés un à un.',
  async collecter(lire) {
    const codes: string[] = [];
    for (let debut: number | null | undefined = 0; debut !== null && debut !== undefined; ) {
      const { hits, next_offset } = liste.parse(JSON.parse(html(await lire(`${API}?limit=200&offset=${debut}`))));
      for (const m of hits) {
        const titre = m.module_title_en ?? '';
        if (m.language_tags?.includes('en') && /^(IN|EI|MA|CIT)\d/.test(m.module_code) && !NON.test(titre) && OUI.test(titre)) codes.push(m.module_code);
      }
      debut = next_offset;
    }
    const rang = (c: string): number => PRIORITE.findIndex((r) => r.test(c));
    const choisis = [...new Set(codes)].sort((a, b) => rang(a) - rang(b) || (a < b ? -1 : 1));
    const cours: CoursEurope[] = [];
    for (const code of choisis.slice(0, FICHES_AU_PLUS)) {
      if (cours.length >= MAXIMUM) break;
      const lu = lireFiche(await lire(`${API}/${code}`));
      if (lu) cours.push(lu);
    }
    for (const code of AJOUTS) {
      const lu = lireFiche(await lire(`${API}/${code}`));
      if (lu) cours.push(lu);
    }
    return cours;
  },
};

export default lecteur;
