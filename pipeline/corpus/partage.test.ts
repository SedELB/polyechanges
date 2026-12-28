import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { compter, deballer, emballer, FICHE, resume } from './partage.js';

const dossier = (): string => mkdtempSync(join(tmpdir(), 'partage-'));
const petiteBase = (chemin: string, cours: number): void => {
  const db = new Database(chemin);
  db.exec('CREATE TABLE cours (universite TEXT, cle TEXT)');
  for (let i = 0; i < cours; i++) db.prepare('INSERT INTO cours VALUES (?, ?)').run(i % 2 ? 'a-kr' : 'b-jp', `C${i}`);
  db.close();
};

describe('partage de la base', () => {
  it('rend la même base après un aller-retour, à la place de l’ancienne', async () => {
    const d = dossier();
    petiteBase(join(d, 'moi.sqlite'), 5);
    petiteBase(join(d, 'autre.sqlite'), 1);
    const f = await emballer(join(d, 'moi.sqlite'), d);
    expect(f.universites).toEqual({ 'a-kr': 2, 'b-jp': 3 });
    expect(resume(f)).toMatch(/^5 cours de 2 universités, faite le \d{4}-\d\d-\d\d/);
    await deballer(join(d, 'autre.sqlite'), d);
    expect(readFileSync(join(d, 'autre.sqlite')).equals(readFileSync(join(d, 'moi.sqlite')))).toBe(true);
  });
  it('garde l’ancienne base quand le paquet est abîmé', async () => {
    const d = dossier();
    petiteBase(join(d, 'moi.sqlite'), 5);
    petiteBase(join(d, 'autre.sqlite'), 1);
    const f = await emballer(join(d, 'moi.sqlite'), d);
    writeFileSync(join(d, FICHE), JSON.stringify({ ...f, sha256: '0'.repeat(64) }));
    await expect(deballer(join(d, 'autre.sqlite'), d)).rejects.toThrow('abîmée');
    expect(compter(join(d, 'autre.sqlite'))).toEqual({ 'b-jp': 1 });
    expect(existsSync(join(d, 'autre.sqlite.recue'))).toBe(false);
  });
});
