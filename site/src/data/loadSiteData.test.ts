import { afterEach, describe, expect, it, vi } from 'vitest';
import { SITE_DATA_FILES } from '../../../shared/siteData';
import { fixtureData } from '../test/fixtures';
import { expectNoForbiddenWords } from '../test/forbiddenWords';
import { loadSiteData } from './loadSiteData';

afterEach(() => vi.unstubAllGlobals());

describe('loadSiteData', () => {
  it('lit chaque fichier sous <base>data/ et assemble SiteData', async () => {
    const urls: string[] = [];
    const bodies: Record<string, unknown> = {
      meta: fixtureData.meta,
      universities: fixtureData.universities,
      'poly-courses': fixtureData.polyCourses,
      'host-courses': fixtureData.hostCourses,
      matches: fixtureData.matches,
      notions: fixtureData.notions,
    };
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      const name = url.replace('/base/data/', '').replace('.json', '');
      return { ok: true, status: 200, json: async () => bodies[name] };
    });
    const data = await loadSiteData('/base/');
    expect(urls.sort()).toEqual(SITE_DATA_FILES.map((f) => `/base/data/${f}.json`).sort());
    expect(data).toEqual(fixtureData);
  });

  it('échoue si un fichier est introuvable', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404, json: async () => ({}) }));
    await expect(loadSiteData('/')).rejects.toThrow(/404/);
  });
});

describe('expectNoForbiddenWords', () => {
  it('refuse les mots interdits', () => {
    const el = document.createElement('div');
    el.textContent = 'Cours Approuvé';
    expect(() => expectNoForbiddenWords(el)).toThrow();
    el.textContent = 'Niveau élevé';
    expect(() => expectNoForbiddenWords(el)).not.toThrow();
  });

  it('admet le mot seulement dans un texte cité tel quel, entre guillemets, avec sa source', () => {
    const el = document.createElement('div');
    const cite = (text: string, source: string | null) => {
      const q = document.createElement('span');
      if (source !== null) q.setAttribute('data-cited-from', source);
      q.textContent = text;
      return q;
    };
    el.replaceChildren(cite('« Les cours approuvés seront reconnus. »', 'https://polymtl.example/fiche'));
    expect(() => expectNoForbiddenWords(el)).not.toThrow();
    // sans source, sans guillemets ou avec une source qui n'est pas une adresse : refusé
    el.replaceChildren(cite('« Les cours approuvés seront reconnus. »', null));
    expect(() => expectNoForbiddenWords(el)).toThrow();
    el.replaceChildren(cite('Les cours approuvés seront reconnus.', 'https://polymtl.example/fiche'));
    expect(() => expectNoForbiddenWords(el)).toThrow();
    el.replaceChildren(cite('« Les cours approuvés seront reconnus. »', 'Poly'));
    expect(() => expectNoForbiddenWords(el)).toThrow();
    // le mot reste interdit dans tout texte écrit par le site, même à côté d'une citation admise
    el.replaceChildren(cite('« Les cours approuvés seront reconnus. »', 'https://polymtl.example/fiche'), 'Cours approuvé');
    expect(() => expectNoForbiddenWords(el)).toThrow();
  });
});
