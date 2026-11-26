import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';

export type Db = import('better-sqlite3').Database;

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/**
 * Migrations numérotées, appliquées dans l'ordre selon `PRAGMA user_version`.
 * Ne jamais modifier une migration déjà livrée : en ajouter une nouvelle.
 */
const migrations: ((db: Db) => void)[] = [
  // 1 : schéma initial (idempotent : une base antérieure aux migrations a déjà ces tables)
  (db) => {
    db.exec(schema);
  },
  // 2 : source sans université (Poly) et type `saved` ; sections et état actif des cours de Poly
  (db) => {
    db.exec(`
      CREATE TABLE sources_new (
        id TEXT PRIMARY KEY,
        university_id TEXT REFERENCES universities(id),
        kind TEXT NOT NULL CHECK (kind IN ('html','pdf','manual','saved')),
        url TEXT NOT NULL,
        reader TEXT NOT NULL
      );
      INSERT INTO sources_new (id, university_id, kind, url, reader)
        SELECT id, university_id, kind, url, reader FROM sources;
      DROP TABLE sources;
      ALTER TABLE sources_new RENAME TO sources;
      ALTER TABLE poly_courses ADD COLUMN groups_json TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE poly_courses ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
    `);
  },
  // 3 : sources de chaque fait d'université et position de chaque cours dans sa copie brute
  (db) => {
    db.exec(`
      ALTER TABLE universities ADD COLUMN provenance_json TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE host_courses ADD COLUMN source_page INTEGER;
      ALTER TABLE host_courses ADD COLUMN source_line INTEGER;
      ALTER TABLE poly_courses ADD COLUMN source_locator_json TEXT;
    `);
  },
  // 4 : pays ouverts (code ISO 3166-1 alpha-2 en majuscules), système de crédits et coordonnées facultatifs
  //     (« non publié » plutôt qu'une valeur inventée ; MoveOn n'a pas de coordonnées pour 13 universités)
  (db) => {
    db.exec(`
      CREATE TABLE universities_new (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        move_on_name TEXT NOT NULL,
        country_code TEXT NOT NULL CHECK (length(country_code) = 2 AND country_code GLOB '[A-Z][A-Z]'),
        city TEXT NOT NULL,
        lat REAL,
        lng REAL,
        website TEXT NOT NULL,
        catalog_url TEXT,
        credit_system TEXT CHECK (credit_system IS NULL OR credit_system IN ('ECTS','local')),
        contact_hours_per_credit REAL,
        terms_json TEXT NOT NULL,
        restrictions TEXT,
        exchange_contact TEXT,
        catalog_public INTEGER NOT NULL,
        provenance_json TEXT NOT NULL DEFAULT '{}',
        CHECK ((lat IS NULL) = (lng IS NULL))
      );
      INSERT INTO universities_new SELECT id, name, move_on_name, country_code, city, lat, lng, website, catalog_url,
        credit_system, contact_hours_per_credit, terms_json, restrictions, exchange_contact, catalog_public, provenance_json
        FROM universities;
      DROP TABLE universities;
      ALTER TABLE universities_new RENAME TO universities;
    `);
  },
  // 5 : faits de l'entente publiés par MoveOn (places, candidatures, moyenne, langues, programmes), en JSON ; NULL = non publié
  (db) => {
    db.exec('ALTER TABLE universities ADD COLUMN exchange_json TEXT');
  },
  // 6 : type `published` (cours relus tels que publiés par le site, quand les pages enregistrées manquent)
  (db) => {
    db.exec(`
      CREATE TABLE sources_new (
        id TEXT PRIMARY KEY,
        university_id TEXT REFERENCES universities(id),
        kind TEXT NOT NULL CHECK (kind IN ('html','pdf','manual','saved','published')),
        url TEXT NOT NULL,
        reader TEXT NOT NULL
      );
      INSERT INTO sources_new (id, university_id, kind, url, reader)
        SELECT id, university_id, kind, url, reader FROM sources;
      DROP TABLE sources;
      ALTER TABLE sources_new RENAME TO sources;
    `);
  },
];

function migrate(db: Db): void {
  let version = db.pragma('user_version', { simple: true }) as number;
  if (version >= migrations.length) return;
  // La reconstruction d'une table exige que les clés étrangères soient désactivées pendant la migration.
  db.pragma('foreign_keys = OFF');
  try {
    for (; version < migrations.length; version++) {
      db.transaction(() => {
        migrations[version](db);
        // Dans la transaction : une violation annule la migration au lieu de laisser la base à moitié migrée.
        const broken = db.pragma('foreign_key_check') as unknown[];
        if (broken.length > 0) {
          throw new Error(`Migration ${version + 1} : clés étrangères violées (${broken.length})`);
        }
        db.pragma(`user_version = ${version + 1}`);
      })();
    }
  } finally {
    db.pragma('foreign_keys = ON');
  }
}

/** Ouvre la base et applique les migrations. `':memory:'` pour les tests. */
export function openDb(path: string): Db {
  const db = new Database(path);
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  try {
    migrate(db);
  } catch (err) {
    db.close();
    throw err;
  }
  db.pragma('foreign_keys = ON');
  return db;
}
