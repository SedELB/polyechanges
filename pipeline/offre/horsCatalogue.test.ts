import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { horsCatalogue } from '../catalogue/horsCatalogue.js';
import type { FichierOffre } from './modele.js';
import { ouvertEnEchange } from './publier.js';

const offres = readdirSync('data/offre')
  .filter((f) => /^[a-z-]+\.json$/.test(f) && !f.includes('semblables'))
  .map((f) => JSON.parse(readFileSync(`data/offre/${f}`, 'utf8')) as FichierOffre)
  .filter((o) => Array.isArray(o.cours) && horsCatalogue(o.universite).size > 0);

describe('cours des autres départements, face à l’offre officielle', () => {
  it('couvre les 14 universités', () => expect(offres).toHaveLength(14));

  it.each(offres.map((o) => [o.universite, o] as const))('%s : chacun est offert, ouvert aux échanges, et en anglais si la liste dit la langue', (universite, offre) => {
    const parCode = new Map(offre.cours.map((c) => [c.id, c]));
    // Sans aucun cours marqué, la liste ne dit pas la langue : la preuve est dans `data/preuves/langue-asie.md`.
    const ditLaLangue = offre.cours.some((c) => c.anglais);
    const fautifs = [...horsCatalogue(universite)].filter((code) => {
      const c = parCode.get(code);
      return !c || !ouvertEnEchange(universite)(c) || (ditLaLangue && !c.anglais);
    });
    expect(fautifs).toEqual([]);
  });
});
