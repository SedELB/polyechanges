-- Le corpus : tout ce que les universités partenaires publient sur leurs cours, nettoyé et relié à sa source.
-- Construit par `npm run corpus:construire`. Les sessions s'écrivent « 2026-3 » : 1 = printemps, 2 = été, 3 = automne, 4 = hiver.
PRAGMA journal_mode = OFF;
PRAGMA synchronous = OFF;

CREATE TABLE universites (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  pays TEXT NOT NULL,
  langue TEXT NOT NULL, -- la langue du pays dans les textes (« ko », « ja », « zh », « th », « en »)
  couverture TEXT NOT NULL -- ce qui a été lu, et ce qui manque
);

CREATE TABLE cours (
  id INTEGER PRIMARY KEY,
  universite TEXT NOT NULL REFERENCES universites (id),
  cle TEXT NOT NULL, -- le code ; « CODE [titre] » quand un même code sert à plusieurs sujets
  code TEXT NOT NULL,
  code_ancien TEXT,
  titre_original TEXT, -- dans la langue du pays ; NULL si l'université ne publie qu'en anglais
  titre_en TEXT,
  titre_fr TEXT,
  faculte TEXT,
  departement TEXT,
  departement_original TEXT,
  niveau TEXT NOT NULL CHECK (niveau IN ('premier-cycle', 'cycles-superieurs', 'mixte')),
  type TEXT, -- la catégorie officielle (« Major Required »)
  credits REAL,
  heures_cours REAL,
  heures_labo REAL,
  donne_en_anglais INTEGER, -- 1 si au moins une section est annoncée en anglais, NULL si l'université ne le dit pas
  langues TEXT, -- les langues d'enseignement publiées, « en,fr » ; NULL si l'université ne les dit pas
  ouvert_echange INTEGER, -- 1 ou 0 si l'université dit elle-même que le cours est ouvert ou fermé aux étudiants en échange, sinon NULL
  plan_en_fichier INTEGER NOT NULL, -- 1 si un plan est un fichier joint, qui n'est pas dans la base
  source TEXT NOT NULL,
  consulte_le TEXT NOT NULL,
  UNIQUE (universite, cle)
);
CREATE INDEX cours_code ON cours (universite, code);

CREATE TABLE offres (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  session TEXT NOT NULL,
  sections INTEGER NOT NULL,
  sections_en_anglais INTEGER, -- NULL si l'université ne dit pas la langue
  PRIMARY KEY (cours_id, session)
) WITHOUT ROWID;

CREATE TABLE textes (
  id INTEGER PRIMARY KEY,
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  nature TEXT NOT NULL CHECK (nature IN ('description', 'objectifs', 'prealables', 'methode', 'evaluation', 'manuels', 'horaire', 'competences', 'notes')),
  langue TEXT NOT NULL CHECK (langue IN ('ko', 'ja', 'zh', 'th', 'en', 'fr', 'de', 'es', 'it', 'nl', 'sv', 'no', 'pt', 'cs', 'pl', 'lt', 'fi', 'mixte')),
  texte TEXT NOT NULL,
  session TEXT, -- la session du plan lu ; NULL pour un recueil ou une traduction
  traduit INTEGER NOT NULL DEFAULT 0, -- 1 = traduction faite par ce projet, pas un texte officiel
  source TEXT NOT NULL,
  consulte_le TEXT NOT NULL
);
CREATE INDEX textes_cours ON textes (cours_id, nature);

CREATE TABLE semaines (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  session TEXT, -- NULL pour un recueil ou un guide officiel, qui vaut toute l’année
  numero INTEGER NOT NULL,
  texte TEXT NOT NULL,
  source TEXT NOT NULL,
  consulte_le TEXT NOT NULL
);
CREATE INDEX semaines_cours ON semaines (cours_id, session, numero);

CREATE TABLE evaluations (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  session TEXT, -- NULL pour un recueil ou un guide officiel, qui vaut toute l’année
  element TEXT NOT NULL, -- tel que publié
  nature TEXT NOT NULL, -- examen-intra, examen-final, examen, devoirs, projet, quiz, presentation, laboratoire, presence, autre
  poids REAL NOT NULL, -- en pour cent
  source TEXT NOT NULL,
  consulte_le TEXT NOT NULL
);
CREATE INDEX evaluations_cours ON evaluations (cours_id);

CREATE TABLE manuels (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  session TEXT, -- NULL pour un recueil ou un guide officiel, qui vaut toute l’année
  role TEXT NOT NULL CHECK (role IN ('principal', 'reference')),
  titre TEXT NOT NULL,
  auteur TEXT,
  editeur TEXT,
  annee TEXT,
  isbn TEXT,
  source TEXT NOT NULL,
  consulte_le TEXT NOT NULL
);
CREATE INDEX manuels_cours ON manuels (cours_id);

-- Les catégories du projet, posées à la main sur les cours d'informatique et de génie électrique.
CREATE TABLE categories (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  categorie TEXT NOT NULL,
  rang INTEGER NOT NULL,
  PRIMARY KEY (cours_id, categorie)
) WITHOUT ROWID;

-- Un texte par cours et par langue, prêt pour l'entraînement : titre, description, objectifs, préalables et semaines du
-- plan le plus complet.
CREATE TABLE documents (
  cours_id INTEGER NOT NULL REFERENCES cours (id),
  langue TEXT NOT NULL,
  texte TEXT NOT NULL,
  caracteres INTEGER NOT NULL,
  richesse INTEGER NOT NULL, -- 1 = titre seul, 2 = description, 3 = description et plan détaillé
  PRIMARY KEY (cours_id, langue)
);

-- Le côté Polytechnique et les paires déjà jugées : les exemples pour entraîner et mesurer le matchage.
CREATE TABLE poly_cours (
  sigle TEXT PRIMARY KEY,
  titre TEXT NOT NULL,
  credits REAL,
  heures TEXT, -- « 3-1.5-4.5 » : cours, laboratoire, travail personnel par semaine
  prealables TEXT,
  description TEXT,
  lien TEXT
);
-- Ce qu'un cours de Poly enseigne, en français et en anglais : la grille de comparaison du site.
CREATE TABLE poly_notions (
  sigle TEXT NOT NULL REFERENCES poly_cours (sigle),
  rang INTEGER NOT NULL,
  notion_fr TEXT NOT NULL,
  notion_en TEXT NOT NULL,
  PRIMARY KEY (sigle, rang)
) WITHOUT ROWID;
CREATE TABLE paires_jugees (
  sigle TEXT NOT NULL,
  universite TEXT NOT NULL,
  code TEXT NOT NULL,
  cours_id INTEGER REFERENCES cours (id), -- NULL si l'université n'est pas encore dans le corpus
  jugement TEXT NOT NULL CHECK (jugement IN ('elevee', 'moyenne', 'faible', 'pas-equivalent')),
  raison TEXT NOT NULL,
  avis INTEGER NOT NULL, -- 1er, 2e… avis sur la même paire
  temoin INTEGER NOT NULL
);
CREATE INDEX paires_sigle ON paires_jugees (sigle, universite);

-- Chercher un mot dans tout le corpus : SELECT … FROM recherche WHERE recherche MATCH 'scheduling'.
CREATE VIRTUAL TABLE recherche USING fts5 (texte, content = 'documents', tokenize = 'trigram');

CREATE VIEW couverture AS
SELECT
  c.universite,
  count(*) AS cours,
  sum(EXISTS (SELECT 1 FROM textes t WHERE t.cours_id = c.id AND t.nature IN ('description', 'objectifs'))) AS avec_description,
  sum(EXISTS (SELECT 1 FROM semaines s WHERE s.cours_id = c.id) OR EXISTS (SELECT 1 FROM textes t WHERE t.cours_id = c.id AND t.nature = 'horaire')) AS avec_semaines,
  sum(EXISTS (SELECT 1 FROM textes t WHERE t.cours_id = c.id AND t.nature = 'prealables')) AS avec_prealables,
  sum(EXISTS (SELECT 1 FROM evaluations e WHERE e.cours_id = c.id) OR EXISTS (SELECT 1 FROM textes t WHERE t.cours_id = c.id AND t.nature = 'evaluation')) AS avec_evaluation,
  sum(EXISTS (SELECT 1 FROM manuels m WHERE m.cours_id = c.id) OR EXISTS (SELECT 1 FROM textes t WHERE t.cours_id = c.id AND t.nature = 'manuels')) AS avec_manuels,
  sum(c.plan_en_fichier) AS plans_en_fichier
FROM cours c
GROUP BY c.universite;
