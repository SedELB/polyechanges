import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findQuoteSpans, snapshotText } from '../provenance/snapshotText.js';
import type { PoliteFetcher } from '../fetch/politeFetch.js';
import { MOVEON_DASHBOARD_URL, MOVEON_FRAMEWORKS, dashboardForm, detailForm, fetchDashboardPartners, parseMoveOnDashboard, splitPrograms } from './moveOnDashboard.js';

const sample = readFileSync(new URL('./fixtures/dashboard-sample.json', import.meta.url), 'utf8');
const detailSample = readFileSync(new URL('./fixtures/detail-sample.json', import.meta.url), 'utf8');
const fullCopy = new URL('../../data/raw/_recherche/moveon/moveon-list.json', import.meta.url);

describe('dashboardForm', () => {
  it('demande la liste des échanges étudiants de Poly', () => {
    expect(dashboardForm(MOVEON_FRAMEWORKS.exchange)).toEqual({
      action: 'load_report_data_on_ajax_load',
      'searched_data[publisher_id]': '10',
      'searched_data[framework_name_ids]': '10',
      ajaxload: '0',
    });
  });
});

describe('detailForm', () => {
  it("demande la fiche détaillée d'une entente par core_id et relation_id", () => {
    expect(detailForm('369', '1195')).toEqual({
      action: 'load_report_data_on_ajax_load',
      'searched_data[publisher_id]': '10',
      'searched_data[core_id]': '369',
      'searched_data[relation_id]': '1195',
      ajaxload: '0',
    });
  });
});

describe('parseMoveOnDashboard sur une fiche détaillée', () => {
  const [p] = parseMoveOnDashboard(detailSample);

  it('lit les champs propres à la fiche, en plus de ceux de la liste', () => {
    expect(p).toMatchObject({ relationId: '1195', coreId: '369', name: 'Stellenbosch University' });
    const f = p.fields;
    expect(f.gpa?.value).toBe('2.6');
    expect(f.languageRequirements?.value).toMatch(/^Oui - Équivalent à English B2/);
    expect(f.housing?.value).toBe('Oui');
    expect(f.fallTerm?.value).toBe('Juillet à Décembre');
    expect(f.winterTerm?.value).toBe('Février à Juillet');
    expect(f.contact?.value).toBe('exchange@sun.ac.za');
    expect(f.comments?.value).toContain('ZAR 9');
  });

  it('chaque extrait est une ligne exacte du texte de la copie JSON, valeurs sur plusieurs lignes comprises', async () => {
    const pages = await snapshotText(Buffer.from(detailSample), 'application/json');
    for (const quote of [p.nameQuote, ...Object.values(p.fields).map((f) => f!.quote)]) {
      expect(findQuoteSpans(pages, quote)).toHaveLength(1);
    }
  });
});

describe('parseMoveOnDashboard', () => {
  const partners = parseMoveOnDashboard(sample);

  it('lit identifiants, pays ISO 2, nom et coordonnées', () => {
    expect(partners).toHaveLength(2);
    expect(partners[0]).toMatchObject({
      relationId: '1195',
      coreId: '369',
      countryCode: 'ZA',
      countryName: 'Afrique du Sud',
      name: 'Stellenbosch University',
      lat: -33.9322,
      lng: 18.8586,
    });
    expect(partners[1].countryCode).toBe('JP');
  });

  it('lit les champs publiés, entités HTML des libellés comprises', () => {
    const f = partners[0].fields;
    expect(f.mobility?.value).toBe('Échange étudiant');
    expect(f.places?.value).toBe("1 x 1 pour le trimestre d'hiver 2027");
    expect(f.applications?.value).toBe('0 candidature (2025-2026) ; 1 candidature 2026-2027');
    expect(f.gpa?.value).toBe('2.6');
    expect(f.languages?.value).toBe('Anglais');
    expect(f.city?.value).toBe('Stellenbosch');
    expect(splitPrograms(f.programs!.value)).toContain('Génie logiciel');
  });

  it('chaque extrait est une ligne exacte du texte de la copie JSON', async () => {
    const pages = await snapshotText(Buffer.from(sample), 'application/json');
    for (const p of partners) {
      for (const quote of [p.nameQuote, ...Object.values(p.fields).map((f) => f!.quote)]) {
        expect(pages[0]).toContain(quote);
        expect(findQuoteSpans(pages, quote)).toHaveLength(1);
      }
    }
  });

  it('laisse absent un champ vide (non publié)', () => {
    const json = JSON.parse(sample) as { labelvalue: { informatics: { relations: { fullname: string }[] }[] }[] };
    json.labelvalue[0].informatics[0].relations[5].fullname = ' ';
    expect(parseMoveOnDashboard(JSON.stringify(json))[0].fields.gpa).toBeUndefined();
  });

  it('refuse une réponse sans labelvalue ou aux coordonnées illisibles', () => {
    expect(() => parseMoveOnDashboard('{}')).toThrow(/labelvalue/);
    const json = JSON.parse(sample) as { labelvalue: { latitude: string | null; longitude: string | null }[] };
    json.labelvalue[0].latitude = 'nord';
    expect(() => parseMoveOnDashboard(JSON.stringify(json))).toThrow(/invalides/);
    json.labelvalue[0].latitude = null;
    expect(() => parseMoveOnDashboard(JSON.stringify(json))).toThrow(/incomplète/);
  });

  it('coordonnées absentes : null (non publiées), jamais 0', () => {
    const json = JSON.parse(sample) as { labelvalue: { latitude: string | null; longitude: string | null }[] };
    json.labelvalue[0].latitude = null;
    json.labelvalue[0].longitude = '';
    expect(parseMoveOnDashboard(JSON.stringify(json))[0]).toMatchObject({ lat: null, lng: null });
  });

  it.skipIf(!existsSync(fullCopy))('lit les 136 universités de la copie complète', () => {
    const all = parseMoveOnDashboard(readFileSync(fullCopy, 'utf8'));
    expect(all).toHaveLength(136);
    expect(new Set(all.map((p) => p.countryCode)).size).toBe(36);
    expect(all.filter((p) => p.fields.places).length).toBe(134);
    expect(all.filter((p) => p.lat === null).length).toBe(13);
  });
});

describe('fetchDashboardPartners', () => {
  it('demande la liste des échanges en POST et la lit, sans GET', async () => {
    const calls: { url: string; form?: Record<string, string> }[] = [];
    const fetcher: PoliteFetcher = {
      get: async () => {
        throw new Error('GET inattendu');
      },
      post: async (url, form) => {
        calls.push({ url, form });
        return { body: Buffer.from(sample), contentType: 'text/html; charset=UTF-8', url };
      },
    };
    const partners = await fetchDashboardPartners(fetcher);
    expect(calls).toEqual([{ url: MOVEON_DASHBOARD_URL, form: dashboardForm(MOVEON_FRAMEWORKS.exchange) }]);
    expect(partners.map((p) => p.name)).toEqual(['Stellenbosch University', 'Doshisha University']);
  });
});
