import { DETAIL_FACT_KEYS, EXCHANGE_FACT_KEYS, type ExchangeFacts, type Provenance, type University, type UniversityFact } from '../../shared/types.js';
import { findQuote, normalizeText } from '../provenance/snapshotText.js';
import { normalizeName } from './moveOn.js';
import type { DashboardPartner } from './moveOnDashboard.js';

/** Copie brute de la liste MoveOn et son texte (`snapshotText`), d'où viennent les extraits des faits. */
export interface DashboardCopy {
  url: string;
  retrievedAt: string;
  sha256: string;
  pages: string[][];
}

export interface DashboardMerge {
  /** Le registre d'abord, dans son ordre (seuls les faits de l'entente sont relus), puis les nouvelles universités dans l'ordre de MoveOn. */
  universities: University[];
  /** Identifiants des universités ajoutées. */
  added: string[];
  /** Identifiants du registre absents de la liste MoveOn (gardés tels quels). */
  missing: string[];
  /** Nouvelles universités dont MoveOn publie des coordonnées hors bornes : laissées non publiées, sans correction devinée. */
  invalidCoordinates: string[];
}

/** Latitude dans [-90, 90] et longitude dans [-180, 180]. */
function plausible(p: DashboardPartner): p is DashboardPartner & { lat: number; lng: number } {
  return p.lat !== null && p.lng !== null && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}

/** Identifiant d'une nouvelle université : `<nom>-<pays>` en minuscules ASCII (« stellenbosch-university-za »). */
export function slugFor(name: string, countryCode: string): string {
  const base = normalizeName(name)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base === '') throw new Error(`Nom d'université sans lettre latine : « ${name} »`);
  return `${base}-${countryCode.toLowerCase()}`;
}

function provenance(copy: DashboardCopy, quote: string): Provenance {
  const found = findQuote(copy.pages, quote);
  if (found.length === 0) throw new Error(`Extrait introuvable dans la copie MoveOn ${copy.sha256} : « ${quote} »`);
  return { url: copy.url, retrievedAt: copy.retrievedAt, sha256: copy.sha256, locator: found[0], quote };
}

/**
 * Extrait des coordonnées : les lignes `labelvalue[i].latitude = …` et `labelvalue[i].longitude = …`, consécutives
 * dans le texte de la copie, jointes par une espace (un extrait peut couvrir des lignes voisines).
 */
function coordinatesQuote(copy: DashboardCopy, p: DashboardPartner): string {
  const index = /^labelvalue\[(\d+)\]\./u.exec(p.nameQuote)?.[1];
  if (index === undefined) throw new Error(`Extrait du nom sans position : « ${p.nameQuote} »`);
  const lat = `labelvalue[${index}].latitude = `;
  const lng = `labelvalue[${index}].longitude = `;
  for (const lines of copy.pages) {
    const i = lines.findIndex((l) => l.startsWith(lat));
    if (i !== -1 && lines[i + 1]?.startsWith(lng)) return `${lines[i]} ${lines[i + 1]}`;
  }
  throw new Error(`Coordonnées de ${p.name} introuvables comme deux lignes voisines de la copie MoveOn`);
}

/**
 * Faits de l'entente (places, candidatures, moyenne, langues, programmes) tels que publiés, chacun avec son extrait.
 * `undefined` quand MoveOn n'en publie aucun.
 */
function exchangeFacts(
  copy: DashboardCopy,
  p: DashboardPartner,
): { exchange: ExchangeFacts; facts: Partial<Record<UniversityFact, Provenance>> } | undefined {
  const exchange: ExchangeFacts = { places: null, applications: null, gpa: null, languages: null, programs: null };
  const facts: Partial<Record<UniversityFact, Provenance>> = {};
  for (const key of EXCHANGE_FACT_KEYS) {
    const field = p.fields[key];
    if (!field) continue;
    exchange[key] = field.value;
    facts[`exchange.${key}`] = provenance(copy, field.quote);
  }
  return Object.keys(facts).length === 0 ? undefined : { exchange, facts };
}

const NO_EXCHANGE: ExchangeFacts = { places: null, applications: null, gpa: null, languages: null, programs: null };

/** Retire de la provenance les faits `exchange.<clé>` des clés données. */
function withoutFacts(u: University, keys: readonly string[]): Partial<Record<UniversityFact, Provenance>> {
  const drop = new Set(keys.map((k) => `exchange.${k}`));
  return Object.fromEntries(Object.entries(u.provenance).filter(([fact]) => !drop.has(fact)));
}

/** Assemble `exchange` : absent quand aucun champ n'est publié. */
function assemble(u: University, exchange: ExchangeFacts, provenance: Partial<Record<UniversityFact, Provenance>>): University {
  const { exchange: _old, ...rest } = u;
  const published = Object.values(exchange).some((v) => v !== null && v !== undefined);
  return published ? { ...rest, exchange, provenance } : { ...rest, provenance };
}

/**
 * Remplace les faits de la liste (places, candidatures, moyenne, langues, programmes) par ceux de la copie (les anciens
 * sont retirés, même s'ils ne sont plus publiés) ; les champs de la fiche détaillée sont gardés.
 */
function withExchange(u: University, copy: DashboardCopy, p: DashboardPartner): University {
  const details = Object.fromEntries(DETAIL_FACT_KEYS.filter((k) => u.exchange?.[k] !== undefined).map((k) => [k, u.exchange?.[k]]));
  const found = exchangeFacts(copy, p);
  return assemble(u, { ...(found?.exchange ?? NO_EXCHANGE), ...details }, { ...withoutFacts(u, EXCHANGE_FACT_KEYS), ...found?.facts });
}

/** Fiche détaillée d'une entente : sa copie et ce qu'on y lit. */
export interface DetailCopy {
  copy: DashboardCopy;
  partner: DashboardPartner;
}

export interface DetailsMerge {
  universities: University[];
  /** Identifiants des universités dont la fiche a été lue. */
  read: string[];
  /** Fiches dont l'université n'est pas dans le registre (nom MoveOn). */
  unknown: string[];
  /** Champs non repris parce qu'ils contiennent une adresse courriel (« identifiant.champ »). */
  withheld: string[];
  /** Champs repris qui emploient un mot que le site n'écrit jamais (`hasReservedWording`) : affichés en citation. */
  reservedWording: string[];
}

/**
 * Mots que le site n'écrit jamais lui-même (règle de `site/src/test/forbiddenWords.ts`). Un champ de fiche qui en
 * contient un est repris tel quel (décision du 26 nov. 2026, ~18 h UTC) : le site l'affiche seulement entre
 * guillemets, comme citation du texte de Poly avec sa source (`QuotedText`). Il est signalé dans `reservedWording`.
 */
export function hasReservedWording(text: string): boolean {
  return /approuv|équivalent officiel|equivalent officiel/i.test(text);
}

/**
 * Rien de nominatif n'est repris des fiches MoveOn (décision du 26 nov. 2026) : un champ qui contient « @ » (adresse
 * courriel, souvent avec le nom d'une personne) est laissé de côté en entier, sans caviardage.
 */
export function hasPersonalContact(text: string): boolean {
  return text.includes('@');
}

/**
 * Relit dans la fiche détaillée de chaque entente les champs de `DETAIL_FACT_KEYS`, chacun avec son extrait dans la
 * copie de la fiche ; les anciens sont retirés (non publié = absent de la fiche). Universités sans fiche : inchangées.
 * Un champ avec une adresse courriel n'est pas repris (`hasPersonalContact`) et figure dans `withheld`.
 */
export function mergeDetails(registry: University[], details: DetailCopy[]): DetailsMerge {
  const byName = new Map(details.map((d) => [normalizeName(d.partner.name), d]));
  const known = new Set(registry.map((u) => u.moveOnName));
  const read: string[] = [];
  const withheld: string[] = [];
  const reservedWording: string[] = [];
  const universities = registry.map((u) => {
    const d = byName.get(u.moveOnName);
    if (d === undefined) return u;
    read.push(u.id);
    const exchange: ExchangeFacts = { ...(u.exchange ?? NO_EXCHANGE) };
    const facts: Partial<Record<UniversityFact, Provenance>> = {};
    for (const key of DETAIL_FACT_KEYS) {
      const published = d.partner.fields[key];
      const personal = published !== undefined && hasPersonalContact(published.value);
      const reserved = published !== undefined && !personal && hasReservedWording(published.value);
      const field = personal ? undefined : published;
      if (personal) withheld.push(`${u.id}.${key}`);
      if (reserved) reservedWording.push(`${u.id}.${key}`);
      exchange[key] = field ? field.value : null;
      if (field) facts[`exchange.${key}`] = provenance(d.copy, field.quote);
    }
    return assemble(u, exchange, { ...withoutFacts(u, DETAIL_FACT_KEYS), ...facts });
  });
  const unknown = details.filter((d) => !known.has(normalizeName(d.partner.name))).map((d) => d.partner.name);
  return { universities, read, unknown, withheld, reservedWording };
}

/** Nouvelle université tirée de MoveOn : seuls les faits publiés sont remplis, avec leur extrait ; le reste est non publié. */
function fromDashboard(copy: DashboardCopy, p: DashboardPartner, id: string): University {
  const facts: Partial<Record<UniversityFact, Provenance>> = { name: provenance(copy, p.nameQuote) };
  if (p.fields.city) facts.city = provenance(copy, p.fields.city.quote);
  const located = plausible(p);
  if (located) facts.coordinates = provenance(copy, coordinatesQuote(copy, p));
  const name = normalizeName(p.name);
  return {
    id,
    name,
    moveOnName: name,
    countryCode: p.countryCode,
    city: p.fields.city ? normalizeText(p.fields.city.value) : '',
    lat: located ? p.lat : null,
    lng: located ? p.lng : null,
    website: '',
    catalogUrl: null,
    creditSystem: null,
    contactHoursPerCredit: null,
    terms: { fall: null, spring: null },
    restrictions: null,
    exchangeContact: null,
    // Comme le squelette d'origine : rien n'indique un catalogue fermé ; sans cours lus, le site dit « catalogue non lu ».
    catalogPublic: true,
    provenance: facts,
  };
}

/**
 * Ajoute au registre les universités de la liste MoveOn qu'il ne connaît pas (même nom normalisé). Les universités
 * déjà présentes gardent leurs faits et leur identifiant, sauf les faits de l'entente (`exchange`), relus dans la copie
 * pour toutes ; un identifiant en double est une erreur.
 */
export function mergeDashboard(registry: University[], partners: DashboardPartner[], copy: DashboardCopy): DashboardMerge {
  const known = new Set(registry.map((u) => u.moveOnName));
  const byName = new Map(partners.map((p) => [normalizeName(p.name), p]));
  const ids = new Set(registry.map((u) => u.id));
  const seen = new Set<string>();
  const added: University[] = [];
  const invalidCoordinates: string[] = [];
  for (const p of partners) {
    const name = normalizeName(p.name);
    seen.add(name);
    if (known.has(name)) continue;
    const id = slugFor(name, p.countryCode);
    if (ids.has(id)) throw new Error(`Identifiant en double : ${id} (« ${name} »)`);
    ids.add(id);
    known.add(name);
    added.push(withExchange(fromDashboard(copy, p, id), copy, p));
    if (p.lat !== null && !plausible(p)) invalidCoordinates.push(id);
  }
  return {
    universities: [
      ...registry.map((u) => {
        const p = byName.get(u.moveOnName);
        return p ? withExchange(u, copy, p) : u;
      }),
      ...added,
    ],
    added: added.map((u) => u.id),
    missing: registry.filter((u) => !seen.has(u.moveOnName)).map((u) => u.id),
    invalidCoordinates,
  };
}
