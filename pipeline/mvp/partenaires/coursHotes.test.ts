import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FICHIERS } from '../../../shared/mvp/index.js';
import { DOSSIER_COLLECTE_HOTES, DOSSIER_SORTIE, UNIVERSITES_RETENUES } from '../config.js';
import { lireCollecte, niveauPublie, versCoursHote, versFichierCoursHotes } from './coursHotes.js';

const collectes = UNIVERSITES_RETENUES.map((u) => lireCollecte(join(DOSSIER_COLLECTE_HOTES, `${u}.json`)));
const de = (u: string) => collectes.find((c) => c.universite === u)!;

describe('cours des universités (data/mvp/cours-hotes)', () => {
  it('reprend toutes les listes publiées', () => {
    expect(collectes.map((c) => [c.universite, c.cours.length])).toEqual([
      ['kaist-kr', 366],
      ['korea-kr', 165],
      ['postech-kr', 179],
      ['snu-kr', 94],
    ]);
  });

  it('garde le niveau publié et la source de chaque cours', () => {
    expect(niveauPublie('undergrad')).toBe('premier-cycle');
    expect(niveauPublie('grad')).toBe('cycles-superieurs');
    expect(niveauPublie(undefined)).toBeNull();
    for (const c of collectes) for (const x of c.cours) expect(x.niveau, `${c.universite} ${x.code}`).not.toBeNull();
    for (const x of de('snu-kr').cours) expect(x.source.consulteLe).toBe('2026-11-12');
    expect(de('kaist-kr').cours.find((x) => x.code === 'CS.10001')?.source.url).toBe('https://cs.kaist.ac.kr/education/undergraduate');
  });

  it('rattache chaque description à la copie brute lue (adresse, date, sha256)', () => {
    for (const c of collectes) {
      for (const x of c.cours) {
        if (!x.description) continue;
        expect(x.description.source.sha256, `${c.universite} ${x.code}`).toMatch(/^[0-9a-f]{64}$/);
      }
    }
    const postech = de('postech-kr').cours.filter((x) => x.description);
    for (const x of postech) expect(x.description!.source.url).toMatch(/^https:\/\/plms\.postech\.ac\.kr\/local\/ubion\/course\/syllabusV\.php\?id=\d+$/);
  });

  it('exporte le lien de la description, jamais son texte', () => {
    const kaist = de('kaist-kr').cours.find((x) => x.code === 'CS.10001')!;
    const exporte = versCoursHote(kaist);
    expect(exporte).toMatchObject({ id: 'CS.10001', code: 'CS.10001', lienDescription: 'https://cs.kaist.ac.kr/education/undergraduate', niveau: 'premier-cycle' });
    expect(JSON.stringify(exporte)).not.toContain(kaist.description!.texte.slice(0, 30));
    const sans = de('korea-kr').cours.find((x) => !x.description)!;
    expect(versCoursHote(sans).lienDescription).toBeNull();
  });

  it('web/public/data/cours-hotes est la traduction exacte de la collecte', () => {
    for (const c of collectes) {
      const ecrit = JSON.parse(readFileSync(join(DOSSIER_SORTIE, FICHIERS.coursHotes(c.universite)), 'utf8'));
      expect(ecrit).toEqual(versFichierCoursHotes(c));
    }
  });
});
