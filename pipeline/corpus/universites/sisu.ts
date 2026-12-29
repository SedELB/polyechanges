/**
 * Sisu, le registre des cours des universités finlandaises : une interface publique, sans connexion. La recherche ne rend que
 * 4 000 réponses au plus : on la refait lettre par lettre, puis on demande les fiches par paquets.
 */
import { complet, Contenus } from '../assembler.js';
import { avancer, type Copies, ouvrirCopies, ouvrirVisite } from '../copies.js';
import { languesDe } from '../langue-europe.js';
import type { Cours, Langue, Niveau } from '../modele.js';
import { enLigne, enTexte, socle } from '../page.js';

interface Site { universite: string; base: string; racine: string; periode: string }
export const AALTO: Site = { universite: 'aalto-university-fi', base: 'https://sisu.aalto.fi', racine: 'aalto-university-root-id', periode: 'aalto-LV-76' };
export const LUT: Site = { universite: 'lut-university-fi', base: 'https://sis-lut.funidata.fi', racine: 'lut-university-root-id', periode: 'lut-curriculum-period-2026-2027' };

const PLAFOND = 4000;
const PAR_PAGE = 1000;
const PAR_PAQUET = 20;
const SIGNES = [...'abcdefghijklmnopqrstuvwxyzäö0123456789'];
interface Recherche { total: number; searchResults: { id: string; code: string }[] }

export async function telechargerSisu({ universite, base, racine }: Site): Promise<void> {
  const copies = ouvrirCopies(universite);
  const visite = ouvrirVisite(copies, { delaiMs: 1000 });
  const api = `${base}/kori/api`;
  const chercher = async (mots: string, debut: number): Promise<Recherche> =>
    JSON.parse(
      (await visite.demander(`recherche/${mots}/${debut}`, (f) => f.get(`${api}/course-unit-search?limit=${PAR_PAGE}&start=${debut}&fullTextQuery=${encodeURIComponent(mots)}&universityOrgId=${racine}&uiLang=en&validity=ONGOING_AND_FUTURE`), (c) => c.startsWith('{"start"'))).corps.toString('utf8'),
    ) as Recherche;
  const ids = new Set<string>();
  const tout = async (mots: string): Promise<void> => {
    const premiere = await chercher(mots, 0);
    if (premiere.total >= PLAFOND && mots.length < 3) {
      for (const s of SIGNES) await tout(mots + s);
      return;
    }
    for (const { id } of premiere.searchResults) ids.add(id);
    for (let debut = PAR_PAGE; debut < premiere.total; debut += PAR_PAGE) for (const { id } of (await chercher(mots, debut)).searchResults) ids.add(id);
  };
  await avancer(`${universite} recherche`, SIGNES, tout);
  await visite.demander('organisations', (f) => f.get(`${api}/organisations?universityOrgId=${racine}`), (c) => c.startsWith('['));
  const liste = [...ids].sort();
  console.log(`${universite} : ${liste.length} fiches`);
  const paquets = Array.from({ length: Math.ceil(liste.length / PAR_PAQUET) }, (_, i) => liste.slice(i * PAR_PAQUET, (i + 1) * PAR_PAQUET));
  await avancer(`${universite} fiches`, paquets, async (p) => {
    await visite.demander(`fiches/${p[0]}+${p.length}`, (f) => f.get(`${api}/course-units?${p.map((id) => `id=${encodeURIComponent(id)}`).join('&')}`), (c) => c.startsWith('['));
  });
  copies.fermer();
}

type Textes = Partial<Record<'en' | 'fi' | 'sv', string>> | null;
export interface FicheSisu {
  id: string; groupId: string; code: string; name: Textes; credits: { min: number; max: number };
  outcomes: Textes; prerequisites: Textes; content: Textes; additional?: Textes; learningMaterial?: Textes;
  studyLevel: string | null; courseUnitType: string | null; possibleAttainmentLanguages: string[]; curriculumPeriodIds: string[]; searchTags?: string[];
  organisations: { organisationId: string; roleUrn: string }[]; documentState: string; validityPeriod?: { startDate?: string; endDate?: string };
}

const NIVEAUX: Record<string, Niveau> = { 'basic-studies': 'premier-cycle', 'intermediate-studies': 'premier-cycle', 'advanced-studies': 'cycles-superieurs', 'postgraduate-studies': 'cycles-superieurs' };
const fin = (urn: string | null | undefined): string => urn?.split(':').at(-1) ?? '';
/** Le texte anglais s'il est publié, sinon celui de la langue d'origine. */
const version = (t: Textes): [string, Langue] | null => {
  for (const l of ['en', 'fi', 'sv'] as const) if (t?.[l] && enTexte(t[l]!)) return [enTexte(t[l]!), l];
  return null;
};

export function lireFicheSisu(f: FicheSisu, unites: ReadonlyMap<string, string>, site: Pick<Site, 'universite' | 'base'>, consulteLe: string): Cours {
  const source = `${site.base}/student/courseunit/${f.id}/brochure`;
  const p = { session: null, source, consulteLe };
  const contenus = new Contenus([]);
  for (const [nature, t] of [['description', f.content], ['objectifs', f.outcomes], ['prealables', f.prerequisites]] as const) {
    const v = version(t);
    if (v) contenus.texte(nature, v[0], p, v[1]);
  }
  const responsable = f.organisations.find((o) => fin(o.roleUrn) === 'responsible-organisation') ?? f.organisations[0];
  const bac = f.searchTags?.some((t) => /^B\.?Sc|^Bachelor/i.test(t));
  const maitrise = f.searchTags?.some((t) => /^M\.?Sc|^Master|^Doctor/i.test(t));
  const parEtiquette: Niveau | null = bac && maitrise ? 'mixte' : bac ? 'premier-cycle' : maitrise ? 'cycles-superieurs' : null;
  return complet(
    socle({
      universite: site.universite, cle: f.code, code: f.code, titreEn: enLigne(f.name?.en ?? '') || null, titreOriginal: enLigne(f.name?.fi ?? f.name?.sv ?? '') || null,
      departement: unites.get(responsable?.organisationId ?? '') ?? null, niveau: NIVEAUX[fin(f.studyLevel)] ?? parEtiquette ?? 'mixte', type: fin(f.courseUnitType) || null,
      credits: f.credits.min === f.credits.max ? f.credits.max : null, source, consulteLe,
    }),
    contenus,
  );
}
/** Les langues où le cours peut se suivre. Aalto précise celle de l'année : « 2026-2027 Autumn I - II, language of instruction: Finnish ». */
export function languesSisu(f: Pick<FicheSisu, 'possibleAttainmentLanguages' | 'additional'>): string[] {
  const annee = [...enTexte(f.additional?.en ?? '').matchAll(/2026-2027[^\n]*language of instruction:\s*([^\n]+)/gi)].flatMap((m) => languesDe(m[1]));
  return annee.length ? [...new Set(annee)] : f.possibleAttainmentLanguages.map(fin).filter((l) => ['en', 'fi', 'sv', 'fr'].includes(l));
}

export function fichesSisu(copies: Copies): { fiches: FicheSisu[]; unites: Map<string, string>; consulteLe: string } {
  const unites = new Map((JSON.parse(copies.lire('organisations')?.corps.toString('utf8') ?? '[]') as { id: string; name: Textes }[]).map((o) => [o.id, enLigne(o.name?.en ?? o.name?.fi ?? '')]));
  // Plusieurs versions d'un même cours : la plus récente.
  const parCode = new Map<string, FicheSisu>();
  let consulteLe = '';
  for (const c of copies.toutes('fiches/')) {
    consulteLe = c.consulteLe;
    for (const f of JSON.parse(c.corps.toString('utf8')) as FicheSisu[]) {
      const deja = parCode.get(f.code);
      if (f.documentState === 'ACTIVE' && (!deja || (deja.validityPeriod?.startDate ?? '') < (f.validityPeriod?.startDate ?? ''))) parCode.set(f.code, f);
    }
  }
  return { fiches: [...parCode.values()], unites, consulteLe };
}

/** Seulement les cours du programme de 2026-2027 : le registre garde aussi les anciens. */
export const lireSisu = (site: Site) => (copies: Copies): Cours[] => {
  const { fiches, unites, consulteLe } = fichesSisu(copies);
  return fiches.filter((f) => f.curriculumPeriodIds.includes(site.periode)).map((f) => ({ ...lireFicheSisu(f, unites, site, consulteLe), langues: languesSisu(f) }));
};
