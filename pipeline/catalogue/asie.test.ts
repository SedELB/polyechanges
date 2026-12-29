import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ajouterCatalogue } from '../mvp/partenaires/ajoutCatalogue.js';
import { lireCollecte } from '../mvp/partenaires/coursHotes.js';
import { collecterAsie, departementDe, heuresDe, UNIVERSITES_ASIE } from './asie.js';
import { assembler } from './assembler.js';
import { horsCatalogue } from './horsCatalogue.js';
import type { CoursCatalogue } from './modele.js';

const jamais = () => Promise.reject(new Error('rien à télécharger'));

describe('catalogues d’Asie hors Corée', () => {
  it('lit les heures par semaine écrites par nos lecteurs', () => {
    expect(heuresDe('3 h de cours, 1 h de travaux dirigés et 2 h de laboratoire par semaine')).toEqual({ cours: 3, laboratoire: 2, travauxDiriges: 1 });
    expect(heuresDe('1,5 h de laboratoire par semaine')).toEqual({ cours: 0, laboratoire: 1.5 });
    expect(heuresDe(null)).toBeNull();
  });

  it('range un cours par département seulement quand son code ou sa page le dit', () => {
    expect(departementDe('indian-institute-of-technology-delhi-iit-delhi-in', 'MTL1010')).toBe('mathematiques');
    expect(departementDe('chulalongkorn-university-th', '2182211')).toBe('genie-electrique');
    expect(departementDe('nagoya-jp', '0051321')).toBe('autre');
  });

  it('garde la langue d’une description chinoise, traduite dans les deux langues', async () => {
    const lus = await collecterAsie('ntust-tw')(jamais);
    const chinois = assembler(lus, { par: 'test', le: '2026-12-22', cours: {} }).filter((c) => c.description?.langueOriginale === 'zh');
    expect(chinois).toHaveLength(16);
    expect(chinois.every((c) => c.description!.en === null && !c.description!.enPublie)).toBe(true);
  });

  it('reprend chaque cours déjà lu, et ne change rien à ce que le site affiche', async () => {
    for (const u of UNIVERSITES_ASIE) {
      const collecte = lireCollecte(`data/mvp/cours-hotes/${u}.json`);
      const catalogue = JSON.parse(readFileSync(`data/catalogue/${u}.json`, 'utf8')) as CoursCatalogue[];
      expect(catalogue.map((c) => c.code).sort(), u).toEqual(collecte.cours.map((c) => c.code).filter((code) => !horsCatalogue(u).has(code)).sort());
      expect(ajouterCatalogue(collecte, catalogue, false), u).toEqual(collecte);
    }
  });
});
