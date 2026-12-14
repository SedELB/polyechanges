import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { University } from '../../shared/types.js';
import { locateInPages } from '../provenance/verify.js';
import { snapshotText } from '../provenance/snapshotText.js';
import { mergeDashboard, mergeDetails, slugFor, type DashboardCopy } from './dashboardRegistry.js';
import { MOVEON_DASHBOARD_URL, parseMoveOnDashboard } from './moveOnDashboard.js';
import { loadUniversities, parseUniversities } from './registry.js';

const sampleBody = readFileSync(new URL('./fixtures/dashboard-sample.json', import.meta.url));

async function copyOf(body: Buffer): Promise<DashboardCopy> {
  return {
    url: 'https://polymtl.adv-pub.moveonca.com/ap-dashboard/admin-ajax.php',
    retrievedAt: '2026-11-25',
    sha256: createHash('sha256').update(body).digest('hex'),
    pages: await snapshotText(body, 'application/json'),
  };
}

const doshisha: University = {
  id: 'doshisha-jp',
  name: 'Doshisha University',
  moveOnName: 'Doshisha University',
  countryCode: 'JP',
  city: 'Kyoto',
  lat: 35.03,
  lng: 135.76,
  website: 'https://www.doshisha.ac.jp',
  catalogUrl: null,
  creditSystem: 'local',
  contactHoursPerCredit: 1,
  terms: { fall: null, spring: null },
  restrictions: null,
  exchangeContact: null,
  catalogPublic: true,
  provenance: {},
};

describe('slugFor', () => {
  it('nom en minuscules ASCII, sans accents ni ponctuation, suivi du pays', () => {
    expect(slugFor('Stellenbosch University', 'ZA')).toBe('stellenbosch-university-za');
    expect(slugFor("École Polytechnique Fédérale de Lausanne (EPFL)", 'CH')).toBe('ecole-polytechnique-federale-de-lausanne-epfl-ch');
    expect(() => slugFor('東京大学', 'JP')).toThrow(/sans lettre latine/);
  });
});

describe('mergeDashboard', () => {
  it('garde le registre tel quel et ajoute les universités inconnues avec leurs extraits', async () => {
    const copy = await copyOf(sampleBody);
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8'));
    const { universities, added, missing, invalidCoordinates } = mergeDashboard([doshisha], partners, copy);
    expect(added).toEqual(['stellenbosch-university-za']);
    expect(missing).toEqual([]);
    expect(invalidCoordinates).toEqual([]);
    // Le registre garde ses faits ; seuls les faits de l'entente sont relus dans la copie.
    const { exchange, provenance, ...rest } = universities[0];
    const { provenance: _p, ...doshishaRest } = doshisha;
    expect(rest).toEqual(doshishaRest);
    expect(exchange).toMatchObject({ languages: expect.any(String) });
    expect(Object.keys(provenance).every((f) => f.startsWith('exchange.'))).toBe(true);
    const za = universities[1];
    expect(za).toMatchObject({
      name: 'Stellenbosch University',
      countryCode: 'ZA',
      city: 'Stellenbosch',
      lat: -33.9322,
      lng: 18.8586,
      website: '',
      creditSystem: null,
      catalogUrl: null,
    });
    expect(za.exchange).toEqual({
      places: "1 x 1 pour le trimestre d'hiver 2027",
      applications: '0 candidature (2025-2026) ; 1 candidature 2026-2027',
      gpa: '2.6',
      languages: 'Anglais',
      programs: 'Génie civil|| Génie électrique|| Génie industriel|| Génie informatique|| Génie logiciel',
    });
    expect(Object.keys(za.provenance).sort()).toEqual([
      'city',
      'coordinates',
      'exchange.applications',
      'exchange.gpa',
      'exchange.languages',
      'exchange.places',
      'exchange.programs',
      'name',
    ]);
    expect(za.provenance['exchange.gpa']?.quote).toBe('labelvalue[0].informatics[0].relations[5].fullname = 2.6');
    expect(za.provenance.coordinates?.quote).toBe('labelvalue[0].latitude = -33.9322 labelvalue[0].longitude = 18.8586');
    // Chaque extrait se retrouve à sa position dans la copie, et le registre obtenu est valide.
    for (const p of Object.values(za.provenance)) {
      expect(p.sha256).toBe(copy.sha256);
      expect(locateInPages(copy.pages, p)).toEqual({ status: 'inchangé', found: p.locator });
    }
    expect(parseUniversities(JSON.parse(JSON.stringify(universities)))).toHaveLength(2);
  });

  it('retire les faits de l’entente que MoveOn ne publie plus', async () => {
    const copy = await copyOf(sampleBody);
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8')).map((p) => ({ ...p, fields: {} }));
    const old = { ...doshisha, exchange: { places: 'x', applications: null, gpa: null, languages: null, programs: null } };
    const [u] = mergeDashboard([old], partners, copy).universities;
    expect(u.exchange).toBeUndefined();
    expect(u.provenance).toEqual({});
  });

  it('signale les universités du registre absentes de MoveOn', async () => {
    const copy = await copyOf(sampleBody);
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8')).filter((p) => p.countryCode !== 'JP');
    expect(mergeDashboard([doshisha], partners, copy).missing).toEqual(['doshisha-jp']);
  });

  it('laisse non publiées des coordonnées hors bornes, sans les corriger', async () => {
    const copy = await copyOf(sampleBody);
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8')).map((p) =>
      p.countryCode === 'ZA' ? { ...p, lat: 38707163, lng: -9135517 } : p,
    );
    const { universities, invalidCoordinates } = mergeDashboard([doshisha], partners, copy);
    expect(invalidCoordinates).toEqual(['stellenbosch-university-za']);
    expect(universities[1]).toMatchObject({ lat: null, lng: null });
    expect(universities[1].provenance.coordinates).toBeUndefined();
  });

  it('refuse un identifiant déjà pris par une autre université', async () => {
    const copy = await copyOf(sampleBody);
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8'));
    const taken = { ...doshisha, id: 'stellenbosch-university-za', moveOnName: 'Autre', name: 'Autre' };
    expect(() => mergeDashboard([doshisha, taken], partners, copy)).toThrow(/Identifiant en double : stellenbosch-university-za/);
  });

  it('refuse un extrait absent de la copie', async () => {
    const copy = { ...(await copyOf(sampleBody)), pages: [['autre chose']] };
    const partners = parseMoveOnDashboard(sampleBody.toString('utf8'));
    expect(() => mergeDashboard([doshisha], partners, copy)).toThrow(/Extrait introuvable/);
  });

  const dir = new URL('../../data/raw/moveon-tableau-de-bord/', import.meta.url);
  const realCopy = existsSync(dir) ? readdirSync(dir).find((f) => f.endsWith('.json')) : undefined;
  const registryFile = new URL('../../data/universities.json', import.meta.url);
  it.skipIf(realCopy === undefined || !existsSync(registryFile))('copie réelle : les 4 universités coréennes du registre retrouvées, les autres partenaires ajoutés sans erreur', async () => {
    const body = readFileSync(new URL(realCopy!, dir));
    // Le registre d'avant la fusion : sans les universités que la fusion a déjà ajoutées (nom lu dans MoveOn).
    const registry = loadUniversities(registryFile.pathname.replace(/^\/([A-Za-z]:)/, '$1')).filter(
      (u) => u.provenance.name?.url !== MOVEON_DASHBOARD_URL,
    );
    // Registre réduit aux 4 universités coréennes du MVP (ménage du 14 déc. 2026).
    expect(registry).toHaveLength(4);
    const partners = parseMoveOnDashboard(body.toString('utf8'));
    const { universities, added, missing, invalidCoordinates } = mergeDashboard(registry, partners, await copyOf(body));
    expect(missing).toEqual([]);
    expect(invalidCoordinates).toEqual(['tecnico-lisboa-ist-pt']);
    expect(universities).toHaveLength(partners.length);
    expect(added).toHaveLength(partners.length - registry.length);
    expect(parseUniversities(JSON.parse(JSON.stringify(universities)))).toHaveLength(partners.length);
  });
});

describe('mergeDetails', () => {
  const detailBody = readFileSync(new URL('./fixtures/detail-sample.json', import.meta.url));

  async function stellenbosch(): Promise<University> {
    const [p] = parseMoveOnDashboard(detailBody.toString('utf8'));
    return { ...doshisha, id: 'stellenbosch-za', name: p.name, moveOnName: p.name, countryCode: 'ZA' };
  }

  it('relit les champs de la fiche, chacun avec son extrait exact dans la copie de la fiche', async () => {
    const copy = await copyOf(detailBody);
    const [partner] = parseMoveOnDashboard(detailBody.toString('utf8'));
    const u = await stellenbosch();
    const { universities, read, unknown } = mergeDetails([u, doshisha], [{ copy, partner }]);
    expect(read).toEqual(['stellenbosch-za']);
    expect(unknown).toEqual([]);
    expect(universities[1]).toBe(doshisha);
    const merged = universities[0];
    expect(merged.exchange?.housing).toBe('Oui');
    expect(merged.exchange?.places).toBeNull();
    expect(merged.exchange).not.toHaveProperty('contact');
    for (const key of ['languageRequirements', 'housing', 'fallTerm', 'winterTerm', 'comments'] as const) {
      const fact = merged.provenance[`exchange.${key}`];
      if (merged.exchange?.[key] === null) {
        expect(fact).toBeUndefined();
        continue;
      }
      expect(fact?.sha256).toBe(copy.sha256);
      expect(locateInPages(copy.pages, fact!)).toEqual({ status: 'inchangé', found: fact!.locator });
    }
    expect(() => parseUniversities(JSON.parse(JSON.stringify(universities)))).not.toThrow();
  });

  it('la relecture de la liste garde les champs de la fiche', async () => {
    const copy = await copyOf(detailBody);
    const [partner] = parseMoveOnDashboard(detailBody.toString('utf8'));
    const withDetails = mergeDetails([await stellenbosch()], [{ copy, partner }]).universities;
    const again = mergeDashboard(withDetails, [partner], copy).universities[0];
    expect(again.exchange?.housing).toBe('Oui');
    expect(again.provenance['exchange.housing']).toEqual(withDetails[0].provenance['exchange.housing']);
  });

  it('ne reprend pas un champ qui contient une adresse courriel, et le signale', async () => {
    const copy = await copyOf(detailBody);
    const [partner] = parseMoveOnDashboard(detailBody.toString('utf8'));
    const comments = { value: 'Écrire à Jeanne Tremblay (jeanne.tremblay@example.org).', quote: 'x' };
    const withEmail = { ...partner, fields: { ...partner.fields, comments } };
    const { universities, withheld } = mergeDetails([await stellenbosch()], [{ copy, partner: withEmail }]);
    expect(withheld).toEqual(['stellenbosch-za.comments']);
    expect(universities[0].exchange?.comments).toBeNull();
    expect(universities[0].provenance['exchange.comments']).toBeUndefined();
    expect(universities[0].exchange?.housing).toBe('Oui');
  });

  it('reprend tel quel, avec son extrait, un champ qui emploie un mot que le site n’écrit jamais (affiché en citation)', async () => {
    const copy = await copyOf(detailBody);
    const [partner] = parseMoveOnDashboard(detailBody.toString('utf8'));
    const comments = { value: 'Les cours approuvés au contrat seront reconnus.', quote: 'x' };
    const merged = mergeDetails([await stellenbosch()], [{ copy, partner: { ...partner, fields: { ...partner.fields, comments } } }]);
    expect(merged.reservedWording).toEqual(['stellenbosch-za.comments']);
    expect(merged.withheld).toEqual([]);
    expect(merged.universities[0].exchange?.comments).toBe('Les cours approuvés au contrat seront reconnus.');
    expect(merged.universities[0].provenance['exchange.comments']?.quote).toBe('x');
  });

  it('signale une fiche dont l’université n’est pas au registre', async () => {
    const copy = await copyOf(detailBody);
    const [partner] = parseMoveOnDashboard(detailBody.toString('utf8'));
    expect(mergeDetails([doshisha], [{ copy, partner }]).unknown).toEqual([partner.name]);
  });
});
